# Discord Merger Bot

> A powerful Discord bot that transfers all content from one Discord server to another — channels, messages, emojis, stickers, and soundboard sounds — preserving original author identity via webhooks.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
  - [Commands Reference](#commands-reference)
  - [Examples](#examples)
- [How It Works](#how-it-works)
  - [Message Transfer Pipeline](#message-transfer-pipeline)
  - [Emoji Transfer](#emoji-transfer)
  - [Sticker Transfer](#sticker-transfer)
  - [Soundboard Transfer](#soundboard-transfer)
- [Internal Functions Reference](#internal-functions-reference)
- [Rate Limits & Performance](#rate-limits--performance)
- [Limitations](#limitations)
- [Logging](#logging)
- [Troubleshooting](#troubleshooting)
- [Project Structure](#project-structure)
- [License](#license)

---

## Overview

**Discord Merger Bot** is a Python-based Discord bot built with `discord.py` that automates the migration of server content between two Discord guilds. It uses **webhooks** to re-post messages while preserving the original author's display name and avatar, creating a faithful recreation of the source server's history.

### Use Cases

- Merging two communities into one server
- Creating a backup/archive of a server
- Migrating from an old server to a new one while keeping message history
- Consolidating multiple Discord servers

---

## Architecture

```
┌─────────────────┐         ┌──────────────────┐
│  Source Server   │         │   Dest Server    │
│  (Guild A)       │         │   (Guild B)      │
├─────────────────┤         ├──────────────────┤
│ #general         │────────▶│ #general         │
│ #random          │────────▶│ #random          │
│ #project-x       │────────▶│ #project-x       │
│ 😀 Emojis        │────────▶│ 😀 Emojis        │
│ 🎨 Stickers      │────────▶│ 🎨 Stickers      │
│ 🔊 Soundboard    │────────▶│ 🔊 Soundboard    │
└─────────────────┘         └──────────────────┘
         │                           ▲
         │    ┌─────────────────┐    │
         └───▶│  Merger Bot     │────┘
              │  (discord.py)   │
              │                 │
              │ • Reads history │
              │ • Creates hooks │
              │ • Re-posts msgs │
              └─────────────────┘
```

### Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Runtime | Python 3.10+ | Main execution environment |
| Bot Framework | discord.py 2.3+ | Discord API wrapper |
| HTTP Client | aiohttp 3.9+ | Soundboard REST API calls |
| Config | python-dotenv | Environment variable management |
| Message Delivery | Discord Webhooks | Author impersonation |

---

## Features

| Feature | Description |
|---------|-------------|
| **Channel Migration** | Recreates text channels with matching names, categories, topics, NSFW flags, and positions |
| **Message Transfer** | Copies all messages preserving content, embeds, and timestamps |
| **Author Preservation** | Uses webhooks to display original author name and avatar |
| **Attachment Handling** | Downloads and re-uploads files, images, and media |
| **Emoji Transfer** | Copies all custom emoji (static and animated) |
| **Sticker Transfer** | Copies all custom stickers (PNG, APNG, GIF, Lottie) |
| **Soundboard Transfer** | Copies all soundboard sounds via Discord REST API |
| **Duplicate Detection** | Skips items that already exist in the destination |
| **Category Preservation** | Recreates category structure and channel ordering |
| **Progress Tracking** | Real-time statistics and logging |
| **Single Channel Mode** | Transfer individual channels selectively |
| **Full Merge Mode** | One command to transfer everything at once |

---

## Prerequisites

### Software Requirements

- **Python 3.10** or higher
- **pip** package manager
- Internet connection

### Discord Requirements

1. A **Discord Bot Application** created on the [Discord Developer Portal](https://discord.com/developers/applications)
2. The bot must be invited to **both** the source and destination servers
3. The bot needs **Administrator** permissions in both servers
4. The following **Privileged Gateway Intents** must be enabled:
   - `Presence Intent`
   - `Server Members Intent`
   - `Message Content Intent`

---

## Installation

### 1. Clone or navigate to the project

```bash
cd ~/DiscordMerger
```

### 2. Create a virtual environment

```bash
python3 -m venv venv
source venv/bin/activate    # macOS/Linux
# venv\Scripts\activate     # Windows
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `discord.py` | >= 2.3.0 | Discord Bot API framework |
| `python-dotenv` | >= 1.0.0 | `.env` file parsing |
| `aiohttp` | >= 3.9.0 | Async HTTP for soundboard API |

---

## Configuration

### 1. Create the `.env` file

```bash
cp .env.example .env
```

### 2. Fill in the values

```env
# Bot token from Discord Developer Portal > Bot > Reset Token
BOT_TOKEN=MTIzNDU2Nzg5MDEyMzQ1Njc4.XXXXXX.XXXXXXXXXXXXXXXXXXXXXXXX

# Right-click server > Copy Server ID (Developer Mode must be ON)
SOURCE_GUILD_ID=123456789012345678
DEST_GUILD_ID=987654321098765432
```

### 3. Enable Developer Mode (to get IDs)

`Discord > Settings > Advanced > Developer Mode > ON`

### Environment Variables Reference

| Variable | Required | Type | Description |
|----------|----------|------|-------------|
| `BOT_TOKEN` | Yes | `string` | The bot's authentication token |
| `SOURCE_GUILD_ID` | Yes | `integer` | Snowflake ID of the source (origin) server |
| `DEST_GUILD_ID` | Yes | `integer` | Snowflake ID of the destination (target) server |

### Internal Constants (in `bot.py`)

| Constant | Default | Description |
|----------|---------|-------------|
| `MESSAGE_DELAY` | `0.6` | Seconds between each webhook message (rate limit safety) |
| `FETCH_LIMIT` | `100` | Messages per API fetch call (max 100) |

---

## Usage

### Starting the Bot

```bash
source venv/bin/activate
python bot.py
```

Expected output:
```
2026-02-25 14:00:00 [INFO] Starting Discord Merger Bot...
2026-02-25 14:00:02 [INFO] Bot connected as MergerBot#1234 (id: 111222333444555666)
2026-02-25 14:00:02 [INFO] Source guild ID : 123456789012345678
2026-02-25 14:00:02 [INFO] Dest guild ID   : 987654321098765432
2026-02-25 14:00:02 [INFO] Commands: !merge | !mergeemojis | !mergestickers | !mergesoundboard | !mergeall
```

### Commands Reference

All commands require **bot owner** permissions (the Discord account that owns the bot application).

---

#### `!merge`
Transfer all text channels and their messages from source to destination.

```
!merge
```

**Behavior:**
1. Iterates through all text channels sorted by category then position
2. Creates matching categories and channels in destination
3. Fetches complete message history (oldest first)
4. Re-posts each message via webhook with author info
5. Reports final statistics

**Response Example:**
```
🚀 Starting transfer:
Arnaqueur Escroc Roublard → AER Epitech Nice
Channels to process: 12

✅ Transfer complete!
Channels created: 12
Messages sent: 4521
Attachments: 234
Emojis: 0 | Stickers: 0 | Sounds: 0
Errors: 3
Duration: 1:24:33
```

---

#### `!mergeone <channel_name>`
Transfer a single text channel by name.

```
!mergeone general
!mergeone memes
```

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `channel_name` | `string` | Yes | Exact name of the source channel (without `#`) |

**Response Example:**
```
🚀 Transferring #general ...
✅ #general transferred (1203 messages total).
```

---

#### `!mergeemojis`
Transfer all custom emojis from source to destination.

```
!mergeemojis
```

**Behavior:**
- Downloads each emoji image from the source
- Creates it in the destination with the same name
- Skips emojis that already exist (name match)
- Handles both static and animated emojis

**Response Example:**
```
😀 Transferring 45 emojis from Arnaqueur Escroc Roublard → AER Epitech Nice ...
✅ Emojis done — 42 transferred, 3 errors.
```

---

#### `!mergestickers`
Transfer all custom stickers from source to destination.

```
!mergestickers
```

**Behavior:**
- Fetches full sticker list from both servers
- Downloads sticker files (PNG, APNG, GIF, Lottie)
- Recreates them with matching name, description, and associated emoji
- Skips duplicates by name

**Response Example:**
```
🎨 Transferring 8 stickers from Arnaqueur Escroc Roublard → AER Epitech Nice ...
✅ Stickers done — 8 transferred, 0 errors.
```

---

#### `!mergesoundboard`
Transfer all soundboard sounds from source to destination.

```
!mergesoundboard
```

**Behavior:**
- Uses Discord REST API v10 directly (not supported natively by discord.py)
- Downloads sound files from Discord CDN
- Encodes to base64 and creates via POST request
- Preserves volume level and associated emoji

**Response Example:**
```
🔊 Transferring soundboard from Arnaqueur Escroc Roublard → AER Epitech Nice ...
✅ Soundboard done — 15 transferred, 0 errors.
```

---

#### `!mergeall`
Execute a complete server merge: emojis, stickers, soundboard, then channels/messages.

```
!mergeall
```

**Behavior:**
Runs all four transfer operations sequentially:
1. **Step 1/4** — Emojis
2. **Step 2/4** — Stickers
3. **Step 3/4** — Soundboard
4. **Step 4/4** — Channels & messages

**Response Example:**
```
🚀 FULL MERGE starting:
Arnaqueur Escroc Roublard → AER Epitech Nice
Emojis: 45 | Channels: 12

📦 Step 1/4 — Emojis...
  ✅ Emojis: 42 transferred, 3 errors.
📦 Step 2/4 — Stickers...
  ✅ Stickers: 8 transferred, 0 errors.
📦 Step 3/4 — Soundboard...
  ✅ Soundboard: 15 transferred, 0 errors.
📦 Step 4/4 — Channels & messages...

🎉 FULL MERGE COMPLETE!
Emojis: 42 | Stickers: 8 | Sounds: 15
Channels: 12 | Messages: 4521 | Attachments: 234
Errors: 6
Duration: 1:28:45
```

---

## How It Works

### Message Transfer Pipeline

```
Source Channel                    Destination Channel
┌──────────────┐                 ┌──────────────────┐
│ Message #1   │                 │                    │
│ Author: Alex │───┐             │ [25/02/2026 14:00]│
│ "Hello!"     │   │  Webhook    │ Alex: Hello!       │
│ 📎 image.png │   ├────────────▶│ 📎 image.png       │
│              │   │             │                    │
│ Message #2   │   │             │ [25/02/2026 14:01]│
│ Author: Bob  │───┘             │ Bob: Hey there!    │
│ "Hey there!" │                 │                    │
└──────────────┘                 └──────────────────┘
```

1. **Fetch**: `channel.history(oldest_first=True)` retrieves all messages
2. **Process**: For each message, extract content, embeds, attachments, stickers
3. **Download**: Attachments are downloaded via `attachment.to_file()`
4. **Repost**: A webhook sends the message with:
   - `username` = original author's display name
   - `avatar_url` = original author's avatar
   - `content` = `[DD/MM/YYYY HH:MM]` + original content
   - `files` = re-uploaded attachments
   - `embeds` = original embeds (max 10)

### Emoji Transfer

```
Source Guild Emojis             Destination Guild
┌──────────────────┐           ┌──────────────────┐
│ :pepe_laugh:     │──read()──▶│ :pepe_laugh:     │
│ :custom_heart:   │──read()──▶│ :custom_heart:   │
│ :guild_logo: (a) │──read()──▶│ :guild_logo: (a) │
└──────────────────┘           └──────────────────┘
       (a) = animated
```

- Uses `emoji.read()` to get raw bytes
- Creates via `guild.create_custom_emoji(name, image)`
- 1-second delay between each to avoid rate limits

### Sticker Transfer

```
Source Sticker                  Destination
┌────────────┐                  ┌────────────┐
│ name       │─────────────────▶│ name       │
│ description│─────────────────▶│ description│
│ emoji      │─────────────────▶│ emoji      │
│ file (PNG) │──read()──File()─▶│ file (PNG) │
└────────────┘                  └────────────┘
```

- Supports formats: PNG, APNG, GIF, Lottie (JSON)
- Uses `sticker.read()` then `discord.File` then `guild.create_sticker()`

### Soundboard Transfer

```
Discord REST API v10
┌─────────────────────────────────────────────────────┐
│ GET  /guilds/{source}/soundboard-sounds             │
│      → [{ name, sound_id, volume, emoji_name }]     │
│                                                      │
│ GET  https://cdn.discordapp.com/soundboard-sounds/id│
│      → binary audio data                             │
│                                                      │
│ POST /guilds/{dest}/soundboard-sounds               │
│      { name, sound: "data:audio/ogg;base64,...",    │
│        volume, emoji_name }                          │
└─────────────────────────────────────────────────────┘
```

- Direct REST API calls via `aiohttp` (discord.py doesn't support soundboard natively)
- Sound files are base64-encoded as data URIs for the creation payload

---

## Internal Functions Reference

### Core Helpers

| Function | Signature | Returns | Description |
|----------|-----------|---------|-------------|
| `get_or_create_category` | `(dest_guild, category_name, position)` | `CategoryChannel \| None` | Finds or creates a matching category in the destination guild. Uses an in-memory cache (`category_map`). |
| `get_or_create_channel` | `(dest_guild, source_channel)` | `TextChannel \| None` | Mirrors a source text channel in the destination. Matches by name + category. Creates if not found. |
| `get_webhook` | `(channel)` | `Webhook` | Returns a reusable webhook named "MergerBot" for the given channel. Caches in `webhook_cache`. |
| `send_via_webhook` | `(webhook, message)` | `None` | Re-sends a single message through a webhook preserving author name, avatar, content, attachments, and embeds. |
| `transfer_channel` | `(source_channel, dest_channel)` | `None` | Fetches full history of source channel and re-posts all messages to dest via webhook. |

### Transfer Functions

| Function | Signature | Returns | Description |
|----------|-----------|---------|-------------|
| `transfer_emojis` | `(source_guild, dest_guild)` | `(int, int)` | Copies all custom emojis. Returns `(success_count, error_count)`. |
| `transfer_stickers` | `(source_guild, dest_guild)` | `(int, int)` | Copies all custom stickers. Returns `(success_count, error_count)`. |
| `transfer_soundboard` | `(source_guild, dest_guild)` | `(int, int)` | Copies all soundboard sounds via REST API. Returns `(success_count, error_count)`. |

### Global State

| Variable | Type | Description |
|----------|------|-------------|
| `webhook_cache` | `dict[int, Webhook]` | Maps destination channel ID to webhook for reuse |
| `category_map` | `dict[str, CategoryChannel]` | Maps category name to created category for deduplication |
| `stats` | `dict[str, int]` | Running counters: channels, messages, attachments, emojis, stickers, sounds, errors |

---

## Rate Limits & Performance

### Discord Rate Limits

| Operation | Rate Limit | Bot Delay |
|-----------|-----------|-----------|
| Webhook message send | ~5/sec per webhook | 0.6s between messages |
| Emoji creation | ~50/hour | 1s between emojis |
| Sticker creation | ~5/min | 1s between stickers |
| Soundboard creation | ~5/min | 1s between sounds |
| Channel creation | ~10/min | As needed |

### Time Estimates

| Server Size | Messages | Estimated Duration |
|-------------|----------|--------------------|
| Small | < 1,000 | ~10 minutes |
| Medium | 1,000 - 10,000 | ~1-2 hours |
| Large | 10,000 - 50,000 | ~8-12 hours |
| Very Large | 50,000+ | ~24+ hours |

> **Tip:** For large servers, consider using `!mergeone` to transfer channels one at a time.

---

## Limitations

| Limitation | Reason |
|-----------|--------|
| **Text channels only** | Voice, forum, and stage channels are not transferred |
| **No roles/permissions** | Role structure and per-channel permissions are not copied |
| **No threads** | Thread messages are not included in channel history traversal |
| **No reactions** | Reactions on messages cannot be added via webhooks |
| **No pins** | Pinned message status is not preserved |
| **Emoji limit** | Destination server emoji capacity depends on its Boost level (50-250) |
| **Sticker limit** | Destination server sticker capacity depends on Boost level (5-60) |
| **2000 char limit** | Messages exceeding 2000 characters are truncated |
| **10 embed limit** | Only the first 10 embeds per message are preserved |
| **Sticker display** | Stickers in messages appear as text `*[Stickers: name]*` |

---

## Logging

### Console Output
Real-time progress is displayed in the terminal with timestamps.

### Log File
A persistent log file `merger.log` is created in the working directory.

### Log Format
```
2026-02-25 14:00:00 [INFO] Bot connected as MergerBot#1234 (id: 111222333444555666)
2026-02-25 14:00:05 [INFO] Processing #general ...
2026-02-25 14:00:05 [INFO] Fetching history for #general ...
2026-02-25 14:00:08 [INFO]   -> 523 messages to transfer in #general
2026-02-25 14:00:38 [INFO]   #general : 50 / 523 messages sent
2026-02-25 14:05:30 [INFO]   #general done (523 messages transferred).
2026-02-25 14:05:30 [ERROR] Failed to send message (id=123456): 400 Bad Request
```

---

## Troubleshooting

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `Source guild not found` | Invalid `SOURCE_GUILD_ID` | Verify the ID; ensure bot is in the server |
| `Destination guild not found` | Invalid `DEST_GUILD_ID` | Verify the ID; ensure bot is in the server |
| `Only the bot owner can run this command` | Non-owner tried a command | Only the bot application owner can use commands |
| `403 Forbidden` | Missing permissions | Ensure bot has Administrator in both servers |
| `400 Bad Request` on emoji | Emoji slots full | Destination server needs more Boost levels |
| `Could not download attachment` | Expired CDN link | Old attachments may have expired URLs |
| `Message Content Intent` errors | Intent not enabled | Enable it in Developer Portal > Bot settings |

### Reset & Retry

If you need to re-run a transfer, the bot will **skip existing channels** (matched by name + category) but will **re-post messages** in them. To start fresh, delete the channels in the destination server first.

---

## Project Structure

```
DiscordMerger/
├── bot.py              # Main bot — all commands and transfer logic
├── requirements.txt    # Python dependencies
├── .env.example        # Environment variable template
├── .env                # Your actual config (git-ignored)
├── .gitignore          # Git ignore rules
├── README.md           # Full documentation
├── swagger.yaml        # OpenAPI 3.0 specification
└── merger.log          # Runtime log (created on first run)
```

---

## License

This project is provided as-is for personal use. Not affiliated with Discord Inc.
