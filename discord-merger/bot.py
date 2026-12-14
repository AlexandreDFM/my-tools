"""
Discord Merger Bot
==================

Transfers all content from one Discord server to another:
- Text channels and their complete message history (via webhooks)
- Custom emojis (static and animated)
- Custom stickers (PNG, APNG, GIF, Lottie)
- Soundboard sounds (via Discord REST API v10)

Messages are re-posted using webhooks to preserve the original author's
display name and avatar. Each message is prefixed with its original timestamp.

Usage:
    python bot.py
    # Then type !mergeall in any Discord channel

Commands:
    !merge           - Transfer all text channels and messages
    !mergeone <name> - Transfer a single channel by name
    !mergeemojis     - Transfer all custom emojis
    !mergestickers   - Transfer all custom stickers
    !mergesoundboard - Transfer all soundboard sounds
    !mergeall        - Transfer everything at once

Requirements:
    - Python 3.10+
    - discord.py >= 2.3.0
    - aiohttp >= 3.9.0
    - python-dotenv >= 1.0.0
    - Bot must be in both servers with Administrator permissions
    - All three Privileged Gateway Intents enabled

Environment Variables:
    BOT_TOKEN         : Discord bot token
    SOURCE_GUILD_ID   : Snowflake ID of the source server
    DEST_GUILD_ID     : Snowflake ID of the destination server
"""

import os
import sys
import asyncio
import io
import logging
from datetime import datetime

import aiohttp
import discord
from discord.ext import commands
from dotenv import load_dotenv

load_dotenv()

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
BOT_TOKEN = os.getenv("BOT_TOKEN")
SOURCE_GUILD_ID = int(os.getenv("SOURCE_GUILD_ID", "0"))
DEST_GUILD_ID = int(os.getenv("DEST_GUILD_ID", "0"))

# Rate-limit safety: short pause between webhook posts (seconds)
MESSAGE_DELAY = 0.6
# How many messages to fetch per API call (max 100)
FETCH_LIMIT = 100

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler("merger.log", encoding="utf-8"),
    ],
)
log = logging.getLogger("discord_merger")

# ---------------------------------------------------------------------------
# Bot setup
# ---------------------------------------------------------------------------
intents = discord.Intents.all()
bot = commands.Bot(command_prefix="!", intents=intents)

# Cache: source_channel_id -> destination webhook
webhook_cache: dict[int, discord.Webhook] = {}
# Cache: source_category_name -> destination category
category_map: dict[str, discord.CategoryChannel] = {}
# Track progress
stats = {
    "channels": 0, "messages": 0, "attachments": 0,
    "emojis": 0, "stickers": 0, "sounds": 0, "errors": 0,
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
async def get_or_create_category(
    dest_guild: discord.Guild, category_name: str | None, position: int = 0
) -> discord.CategoryChannel | None:
    """Find or create a matching category in the destination guild.

    Uses an in-memory cache (``category_map``) to avoid redundant API calls.
    Matching is case-insensitive on the category name.

    Args:
        dest_guild: The destination Discord guild.
        category_name: Name of the category to find/create. If ``None``,
            returns ``None`` immediately (channel has no category).
        position: Position index for the category if newly created.

    Returns:
        The existing or newly created ``CategoryChannel``, or ``None``
        if ``category_name`` is ``None``.

    Raises:
        discord.HTTPException: If the category creation fails.
    """
    if category_name is None:
        return None
    if category_name in category_map:
        return category_map[category_name]

    # Check if it already exists
    for cat in dest_guild.categories:
        if cat.name.lower() == category_name.lower():
            category_map[category_name] = cat
            return cat

    # Create it
    new_cat = await dest_guild.create_category(category_name, position=position)
    category_map[category_name] = new_cat
    log.info("Created category: %s", category_name)
    return new_cat


async def get_or_create_channel(
    dest_guild: discord.Guild,
    source_channel: discord.abc.GuildChannel,
) -> discord.TextChannel | None:
    """Mirror a source text channel in the destination guild.

    Creates the destination channel with the same name, category, topic,
    NSFW flag, and position as the source channel. If a channel with the
    same name already exists in the matching category, it is reused.

    Args:
        dest_guild: The destination Discord guild.
        source_channel: The source channel to mirror. Must be a
            ``TextChannel``; other channel types return ``None``.

    Returns:
        The existing or newly created ``TextChannel`` in the destination,
        or ``None`` if the source is not a text channel.

    Raises:
        discord.HTTPException: If the channel creation fails.
    """
    if not isinstance(source_channel, discord.TextChannel):
        return None

    cat_name = source_channel.category.name if source_channel.category else None
    dest_category = await get_or_create_category(
        dest_guild,
        cat_name,
        source_channel.category.position if source_channel.category else 0,
    )

    # Check if channel already exists in the destination
    for ch in dest_guild.text_channels:
        same_name = ch.name.lower() == source_channel.name.lower()
        same_cat = (
            (ch.category is None and dest_category is None)
            or (
                ch.category is not None
                and dest_category is not None
                and ch.category.id == dest_category.id
            )
        )
        if same_name and same_cat:
            return ch

    # Create it
    new_channel = await dest_guild.create_text_channel(
        name=source_channel.name,
        category=dest_category,
        topic=source_channel.topic or "",
        nsfw=source_channel.nsfw,
        position=source_channel.position,
    )
    log.info("Created channel: #%s (category: %s)", new_channel.name, cat_name)
    stats["channels"] += 1
    return new_channel


async def get_webhook(channel: discord.TextChannel) -> discord.Webhook:
    """Get or create a reusable webhook named 'MergerBot' for a channel.

    Webhooks are cached in ``webhook_cache`` (keyed by channel ID) to
    minimize API calls. If no cached webhook exists, it first checks
    for an existing webhook named 'MergerBot' in the channel before
    creating a new one.

    Args:
        channel: The destination text channel that needs a webhook.

    Returns:
        A ``discord.Webhook`` instance ready to send messages.

    Raises:
        discord.HTTPException: If webhook listing or creation fails.
    """
    if channel.id in webhook_cache:
        return webhook_cache[channel.id]

    # Try to reuse an existing bot-created webhook
    webhooks = await channel.webhooks()
    for wh in webhooks:
        if wh.name == "MergerBot":
            webhook_cache[channel.id] = wh
            return wh

    wh = await channel.create_webhook(name="MergerBot")
    webhook_cache[channel.id] = wh
    return wh


async def send_via_webhook(
    webhook: discord.Webhook,
    message: discord.Message,
) -> None:
    """Re-send a message through a webhook, preserving author identity.

    Reconstructs the message with:
    - ``username``: Original author's display name
    - ``avatar_url``: Original author's avatar
    - ``content``: ``[DD/MM/YYYY HH:MM]`` prefix + original text
    - ``embeds``: Up to 10 original embeds
    - ``files``: Attachments downloaded and re-uploaded
    - Sticker references rendered as italicized text

    Content is truncated to 2000 characters if it exceeds Discord's limit.
    Empty messages (no content, files, or embeds) are silently skipped.

    Args:
        webhook: The destination webhook to send through.
        message: The original ``discord.Message`` to replicate.

    Returns:
        None. Updates ``stats`` counters as a side effect.
    """
    author = message.author
    display_name = author.display_name
    avatar_url = author.display_avatar.url if author.display_avatar else None

    # Build content with timestamp prefix
    timestamp_str = message.created_at.strftime("%d/%m/%Y %H:%M")
    content_parts: list[str] = []

    # Original message content
    if message.content:
        content_parts.append(message.content)

    # Handle embeds from the original message
    embeds = list(message.embeds) if message.embeds else []

    # Handle stickers (mention them as text since webhooks can't send stickers)
    if message.stickers:
        sticker_names = ", ".join(s.name for s in message.stickers)
        content_parts.append(f"*[Stickers: {sticker_names}]*")

    content = "\n".join(content_parts) if content_parts else None

    # Handle attachments → download and re-upload as files
    files: list[discord.File] = []
    for attachment in message.attachments:
        try:
            file = await attachment.to_file()
            files.append(file)
            stats["attachments"] += 1
        except Exception as exc:
            log.warning("Could not download attachment %s: %s", attachment.filename, exc)
            if content is None:
                content = ""
            content += f"\n*[Attachment lost: {attachment.filename}]*"
            stats["errors"] += 1

    # Don't send empty messages
    if not content and not files and not embeds:
        return

    # Add timestamp as a small footer
    prefix = f"`[{timestamp_str}]` "
    if content:
        content = prefix + content
    else:
        content = prefix + "*(fichier/embed)*"

    # Discord webhook content limit is 2000 chars
    if content and len(content) > 2000:
        content = content[:1997] + "..."

    try:
        await webhook.send(
            content=content,
            username=display_name,
            avatar_url=avatar_url,
            embeds=embeds[:10],  # max 10 embeds
            files=files,
            wait=True,
        )
        stats["messages"] += 1
    except discord.HTTPException as exc:
        log.error("Failed to send message (id=%s): %s", message.id, exc)
        stats["errors"] += 1


async def transfer_channel(
    source_channel: discord.TextChannel,
    dest_channel: discord.TextChannel,
) -> None:
    """Copy every message from a source channel to a destination channel.

    Fetches the complete message history from the source (oldest first)
    and re-posts each message via webhook to the destination channel.
    Progress is logged every 50 messages.

    A delay of ``MESSAGE_DELAY`` seconds is applied between each message
    to respect Discord's webhook rate limits.

    Args:
        source_channel: The channel to read messages from.
        dest_channel: The channel to post messages to (via webhook).

    Returns:
        None. Updates ``stats`` counters as a side effect.
    """
    webhook = await get_webhook(dest_channel)

    # Collect all messages (oldest first)
    messages: list[discord.Message] = []
    log.info(
        "Fetching history for #%s ...",
        source_channel.name,
    )
    async for msg in source_channel.history(limit=None, oldest_first=True):
        messages.append(msg)

    log.info(
        "  -> %d messages to transfer in #%s",
        len(messages),
        source_channel.name,
    )

    for i, msg in enumerate(messages, 1):
        await send_via_webhook(webhook, msg)
        if i % 50 == 0:
            log.info("  #%s : %d / %d messages sent", dest_channel.name, i, len(messages))
        await asyncio.sleep(MESSAGE_DELAY)

    log.info(
        "  #%s done (%d messages transferred).",
        dest_channel.name,
        len(messages),
    )


# ---------------------------------------------------------------------------
# Emoji / Sticker / Soundboard helpers
# ---------------------------------------------------------------------------
async def transfer_emojis(
    source_guild: discord.Guild, dest_guild: discord.Guild
) -> tuple[int, int]:
    """Copy all custom emojis from source to destination guild.

    Downloads each emoji's image bytes and recreates it in the destination.
    Emojis that already exist (case-insensitive name match) are skipped.
    A 1-second delay is applied between each creation for rate limiting.

    Supports both static and animated emojis.

    Args:
        source_guild: The guild to copy emojis from.
        dest_guild: The guild to copy emojis to.

    Returns:
        A tuple of ``(success_count, error_count)``.

    Note:
        Discord limits emojis per server by Boost level:
        Level 0: 50, Level 1: 100, Level 2: 150, Level 3: 250.
    """
    existing_names = {e.name.lower() for e in dest_guild.emojis}
    success = 0
    errors = 0

    for emoji in source_guild.emojis:
        if emoji.name.lower() in existing_names:
            log.info("  Emoji :%s: already exists, skipping.", emoji.name)
            continue
        try:
            emoji_bytes = await emoji.read()
            await dest_guild.create_custom_emoji(
                name=emoji.name,
                image=emoji_bytes,
                reason="Merger: imported from source server",
            )
            success += 1
            stats["emojis"] += 1
            log.info("  Emoji :%s: transferred.", emoji.name)
            await asyncio.sleep(1)  # rate limit safety
        except discord.HTTPException as exc:
            log.error("  Failed to create emoji :%s: — %s", emoji.name, exc)
            errors += 1
            stats["errors"] += 1

    return success, errors


async def transfer_stickers(
    source_guild: discord.Guild, dest_guild: discord.Guild
) -> tuple[int, int]:
    """Copy all custom stickers from source to destination guild.

    Downloads each sticker's file data and recreates it in the destination
    with matching name, description, and associated emoji.
    Stickers that already exist (case-insensitive name match) are skipped.

    Supported formats:
    - PNG (``.png``)
    - APNG (animated PNG, saved as ``.png``)
    - GIF (``.gif``)
    - Lottie (``.json``)

    Args:
        source_guild: The guild to copy stickers from.
        dest_guild: The guild to copy stickers to.

    Returns:
        A tuple of ``(success_count, error_count)``.

    Note:
        Discord limits stickers per server by Boost level:
        Level 0: 5, Level 1: 15, Level 2: 30, Level 3: 60.
    """
    # Fetch full sticker list
    source_stickers = await source_guild.fetch_stickers()
    dest_stickers = await dest_guild.fetch_stickers()
    existing_names = {s.name.lower() for s in dest_stickers}
    success = 0
    errors = 0

    for sticker in source_stickers:
        if sticker.name.lower() in existing_names:
            log.info("  Sticker '%s' already exists, skipping.", sticker.name)
            continue
        try:
            # Download the sticker file
            sticker_data = await sticker.read()
            # Determine file extension from format
            fmt_map = {
                discord.StickerFormatType.png: "png",
                discord.StickerFormatType.apng: "png",
                discord.StickerFormatType.lottie: "json",
                discord.StickerFormatType.gif: "gif",
            }
            ext = fmt_map.get(sticker.format, "png")
            filename = f"{sticker.name}.{ext}"

            file = discord.File(io.BytesIO(sticker_data), filename=filename)
            await dest_guild.create_sticker(
                name=sticker.name,
                description=sticker.description or "Imported sticker",
                emoji=sticker.emoji or "\U0001f600",
                file=file,
                reason="Merger: imported from source server",
            )
            success += 1
            stats["stickers"] += 1
            log.info("  Sticker '%s' transferred.", sticker.name)
            await asyncio.sleep(1)
        except discord.HTTPException as exc:
            log.error("  Failed to create sticker '%s': %s", sticker.name, exc)
            errors += 1
            stats["errors"] += 1

    return success, errors


async def transfer_soundboard(
    source_guild: discord.Guild, dest_guild: discord.Guild
) -> tuple[int, int]:
    """Copy all soundboard sounds from source to destination via REST API.

    Uses the Discord REST API v10 directly (via ``aiohttp``) since
    ``discord.py`` does not natively support the Soundboard API.

    Workflow:
    1. ``GET /guilds/{source_id}/soundboard-sounds`` — list source sounds
    2. ``GET /guilds/{dest_id}/soundboard-sounds`` — list dest sounds
       for deduplication
    3. For each new sound:
       a. Download audio from ``cdn.discordapp.com/soundboard-sounds/{id}``
       b. Encode as base64 data URI
       c. ``POST /guilds/{dest_id}/soundboard-sounds`` — create sound

    Sounds that already exist (case-insensitive name match) are skipped.
    Preserves: name, audio data, volume, associated emoji.

    Args:
        source_guild: The guild to copy sounds from.
        dest_guild: The guild to copy sounds to.

    Returns:
        A tuple of ``(success_count, error_count)``.
    """
    success = 0
    errors = 0
    headers = {
        "Authorization": f"Bot {BOT_TOKEN}",
        "User-Agent": "DiscordMergerBot (https://github.com/merger, 1.0)",
    }

    async with aiohttp.ClientSession(headers=headers) as session:
        # 1. Fetch source sounds
        async with session.get(
            f"https://discord.com/api/v10/guilds/{source_guild.id}/soundboard-sounds"
        ) as resp:
            if resp.status != 200:
                log.error("Could not fetch source soundboard: %s", await resp.text())
                return 0, 1
            source_data = await resp.json()

        source_sounds = source_data if isinstance(source_data, list) else source_data.get("items", [])

        # 2. Fetch dest sounds to skip duplicates
        async with session.get(
            f"https://discord.com/api/v10/guilds/{dest_guild.id}/soundboard-sounds"
        ) as resp:
            if resp.status == 200:
                dest_data = await resp.json()
                dest_sounds = dest_data if isinstance(dest_data, list) else dest_data.get("items", [])
                existing_names = {s["name"].lower() for s in dest_sounds}
            else:
                existing_names = set()

        # 3. Transfer each sound
        for sound in source_sounds:
            name = sound.get("name", "unknown")
            sound_id = sound.get("sound_id") or sound.get("id")
            if name.lower() in existing_names:
                log.info("  Sound '%s' already exists, skipping.", name)
                continue

            try:
                # Download sound file
                sound_url = f"https://cdn.discordapp.com/soundboard-sounds/{sound_id}"
                async with session.get(sound_url) as dl_resp:
                    if dl_resp.status != 200:
                        log.warning("  Could not download sound '%s' (HTTP %s)", name, dl_resp.status)
                        errors += 1
                        stats["errors"] += 1
                        continue
                    sound_bytes = await dl_resp.read()

                # Encode to base64 data URI
                import base64
                b64 = base64.b64encode(sound_bytes).decode("utf-8")
                content_type = dl_resp.content_type or "audio/ogg"
                data_uri = f"data:{content_type};base64,{b64}"

                # Create sound in destination
                payload = {
                    "name": name,
                    "sound": data_uri,
                    "volume": sound.get("volume", 1.0),
                    "emoji_name": sound.get("emoji_name"),
                }
                if sound.get("emoji_id"):
                    payload["emoji_id"] = sound["emoji_id"]

                async with session.post(
                    f"https://discord.com/api/v10/guilds/{dest_guild.id}/soundboard-sounds",
                    json=payload,
                ) as create_resp:
                    if create_resp.status in (200, 201):
                        success += 1
                        stats["sounds"] += 1
                        log.info("  Sound '%s' transferred.", name)
                    else:
                        body = await create_resp.text()
                        log.error("  Failed to create sound '%s': %s %s", name, create_resp.status, body)
                        errors += 1
                        stats["errors"] += 1

                await asyncio.sleep(1)
            except Exception as exc:
                log.error("  Error transferring sound '%s': %s", name, exc, exc_info=True)
                errors += 1
                stats["errors"] += 1

    return success, errors


# ---------------------------------------------------------------------------
# Bot events & commands
# ---------------------------------------------------------------------------
@bot.event
async def on_ready():
    log.info("Bot connected as %s (id: %s)", bot.user, bot.user.id)
    log.info("Source guild ID : %s", SOURCE_GUILD_ID)
    log.info("Dest guild ID   : %s", DEST_GUILD_ID)
    log.info('Commands: !merge | !mergeemojis | !mergestickers | !mergesoundboard | !mergeall')


@bot.command(name="merge")
@commands.is_owner()
async def merge(ctx: commands.Context):
    """Start the full server transfer."""
    source_guild = bot.get_guild(SOURCE_GUILD_ID)
    dest_guild = bot.get_guild(DEST_GUILD_ID)

    if source_guild is None:
        await ctx.send("❌ Source guild not found. Check SOURCE_GUILD_ID.")
        return
    if dest_guild is None:
        await ctx.send("❌ Destination guild not found. Check DEST_GUILD_ID.")
        return

    await ctx.send(
        f"🚀 Starting transfer:\n"
        f"**{source_guild.name}** → **{dest_guild.name}**\n"
        f"Channels to process: {len(source_guild.text_channels)}"
    )

    start = datetime.now()

    # Sort channels by category position then channel position
    sorted_channels = sorted(
        source_guild.text_channels,
        key=lambda c: (
            c.category.position if c.category else -1,
            c.position,
        ),
    )

    for source_ch in sorted_channels:
        log.info("Processing #%s ...", source_ch.name)
        try:
            dest_ch = await get_or_create_channel(dest_guild, source_ch)
            if dest_ch is None:
                log.warning("Skipped non-text channel: %s", source_ch.name)
                continue
            await transfer_channel(source_ch, dest_ch)
        except Exception as exc:
            log.error("Error processing #%s: %s", source_ch.name, exc, exc_info=True)
            stats["errors"] += 1

    elapsed = datetime.now() - start
    summary = (
        f"✅ **Transfer complete!**\n"
        f"Channels created: {stats['channels']}\n"
        f"Messages sent: {stats['messages']}\n"
        f"Attachments: {stats['attachments']}\n"
        f"Emojis: {stats['emojis']} | Stickers: {stats['stickers']} | "
        f"Sounds: {stats['sounds']}\n"
        f"Errors: {stats['errors']}\n"
        f"Duration: {elapsed}"
    )
    log.info(summary)
    await ctx.send(summary)


@bot.command(name="mergeone")
@commands.is_owner()
async def mergeone(ctx: commands.Context, channel_name: str):
    """Transfer a single channel by name. Usage: !mergeone general"""
    source_guild = bot.get_guild(SOURCE_GUILD_ID)
    dest_guild = bot.get_guild(DEST_GUILD_ID)

    if source_guild is None or dest_guild is None:
        await ctx.send("❌ Guild not found. Check your .env IDs.")
        return

    source_ch = discord.utils.get(source_guild.text_channels, name=channel_name)
    if source_ch is None:
        await ctx.send(f"❌ Channel `#{channel_name}` not found in source server.")
        return

    await ctx.send(f"🚀 Transferring **#{channel_name}** ...")

    dest_ch = await get_or_create_channel(dest_guild, source_ch)
    if dest_ch is None:
        await ctx.send("❌ Could not create destination channel.")
        return

    await transfer_channel(source_ch, dest_ch)
    await ctx.send(
        f"✅ **#{channel_name}** transferred ({stats['messages']} messages total)."
    )


@bot.command(name="mergeemojis")
@commands.is_owner()
async def mergeemojis(ctx: commands.Context):
    """Transfer all custom emojis from source to dest."""
    source_guild = bot.get_guild(SOURCE_GUILD_ID)
    dest_guild = bot.get_guild(DEST_GUILD_ID)
    if source_guild is None or dest_guild is None:
        await ctx.send("❌ Guild not found. Check your .env IDs.")
        return

    await ctx.send(
        f"😀 Transferring **{len(source_guild.emojis)}** emojis from "
        f"**{source_guild.name}** → **{dest_guild.name}** ..."
    )
    ok, err = await transfer_emojis(source_guild, dest_guild)
    await ctx.send(f"✅ Emojis done — {ok} transferred, {err} errors.")


@bot.command(name="mergestickers")
@commands.is_owner()
async def mergestickers(ctx: commands.Context):
    """Transfer all custom stickers from source to dest."""
    source_guild = bot.get_guild(SOURCE_GUILD_ID)
    dest_guild = bot.get_guild(DEST_GUILD_ID)
    if source_guild is None or dest_guild is None:
        await ctx.send("❌ Guild not found. Check your .env IDs.")
        return

    source_stickers = await source_guild.fetch_stickers()
    await ctx.send(
        f"🎨 Transferring **{len(source_stickers)}** stickers from "
        f"**{source_guild.name}** → **{dest_guild.name}** ..."
    )
    ok, err = await transfer_stickers(source_guild, dest_guild)
    await ctx.send(f"✅ Stickers done — {ok} transferred, {err} errors.")


@bot.command(name="mergesoundboard")
@commands.is_owner()
async def mergesoundboard(ctx: commands.Context):
    """Transfer all soundboard sounds from source to dest."""
    source_guild = bot.get_guild(SOURCE_GUILD_ID)
    dest_guild = bot.get_guild(DEST_GUILD_ID)
    if source_guild is None or dest_guild is None:
        await ctx.send("❌ Guild not found. Check your .env IDs.")
        return

    await ctx.send(
        f"🔊 Transferring soundboard from "
        f"**{source_guild.name}** → **{dest_guild.name}** ..."
    )
    ok, err = await transfer_soundboard(source_guild, dest_guild)
    await ctx.send(f"✅ Soundboard done — {ok} transferred, {err} errors.")


@bot.command(name="mergeall")
@commands.is_owner()
async def mergeall(ctx: commands.Context):
    """Transfer EVERYTHING: channels+messages, emojis, stickers, soundboard."""
    source_guild = bot.get_guild(SOURCE_GUILD_ID)
    dest_guild = bot.get_guild(DEST_GUILD_ID)
    if source_guild is None or dest_guild is None:
        await ctx.send("❌ Guild not found. Check your .env IDs.")
        return

    start = datetime.now()
    await ctx.send(
        f"🚀 **FULL MERGE** starting:\n"
        f"**{source_guild.name}** → **{dest_guild.name}**\n"
        f"Emojis: {len(source_guild.emojis)} | "
        f"Channels: {len(source_guild.text_channels)}"
    )

    # 1. Emojis
    await ctx.send("📦 **Step 1/4** — Emojis...")
    e_ok, e_err = await transfer_emojis(source_guild, dest_guild)
    await ctx.send(f"  ✅ Emojis: {e_ok} transferred, {e_err} errors.")

    # 2. Stickers
    await ctx.send("📦 **Step 2/4** — Stickers...")
    s_ok, s_err = await transfer_stickers(source_guild, dest_guild)
    await ctx.send(f"  ✅ Stickers: {s_ok} transferred, {s_err} errors.")

    # 3. Soundboard
    await ctx.send("📦 **Step 3/4** — Soundboard...")
    sb_ok, sb_err = await transfer_soundboard(source_guild, dest_guild)
    await ctx.send(f"  ✅ Soundboard: {sb_ok} transferred, {sb_err} errors.")

    # 4. Channels & messages
    await ctx.send("📦 **Step 4/4** — Channels & messages...")
    sorted_channels = sorted(
        source_guild.text_channels,
        key=lambda c: (c.category.position if c.category else -1, c.position),
    )
    for source_ch in sorted_channels:
        log.info("Processing #%s ...", source_ch.name)
        try:
            dest_ch = await get_or_create_channel(dest_guild, source_ch)
            if dest_ch is None:
                continue
            await transfer_channel(source_ch, dest_ch)
        except Exception as exc:
            log.error("Error processing #%s: %s", source_ch.name, exc, exc_info=True)
            stats["errors"] += 1

    elapsed = datetime.now() - start
    summary = (
        f"🎉 **FULL MERGE COMPLETE!**\n"
        f"Emojis: {stats['emojis']} | Stickers: {stats['stickers']} | "
        f"Sounds: {stats['sounds']}\n"
        f"Channels: {stats['channels']} | Messages: {stats['messages']} | "
        f"Attachments: {stats['attachments']}\n"
        f"Errors: {stats['errors']}\n"
        f"Duration: {elapsed}"
    )
    log.info(summary)
    await ctx.send(summary)


@merge.error
@mergeone.error
@mergeemojis.error
@mergestickers.error
@mergesoundboard.error
@mergeall.error
async def command_error(ctx: commands.Context, error):
    if isinstance(error, commands.NotOwner):
        await ctx.send("⛔ Only the bot owner can run this command.")
    else:
        log.error("Command error: %s", error, exc_info=True)
        await ctx.send(f"❌ Error: {error}")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
def main():
    if not BOT_TOKEN or BOT_TOKEN == "your_bot_token_here":
        print("❌ Please set BOT_TOKEN in your .env file!")
        sys.exit(1)
    if SOURCE_GUILD_ID == 0 or DEST_GUILD_ID == 0:
        print("❌ Please set SOURCE_GUILD_ID and DEST_GUILD_ID in your .env file!")
        sys.exit(1)

    log.info("Starting Discord Merger Bot...")
    bot.run(BOT_TOKEN)


if __name__ == "__main__":
    main()
