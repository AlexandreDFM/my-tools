# my-tools

Small standalone tools, each in its own folder with its own README and setup. Every tool was imported with its full git history.

| Tool | Stack | Description |
|---|---|---|
| [`header`](header/) | Python | Prepends license/copyright headers to source files, with the file name and an auto-generated description, configured through a `.env` file. |
| [`discord-merger`](discord-merger/) | Python, discord.py | Discord bot that copies a whole server into another one (channels, messages, emojis, stickers, soundboard) and keeps the original authors through webhooks. |
| [`printer-fool`](printer-fool/) | Python, Flask, Next.js + Tauri | Driver for the ZJ-8360 USB thermal receipt printer: CLI, REST API, JSON templates, QR codes and a desktop front end. |

## Origin

| Folder | Former repository |
|---|---|
| `header/` | `AlexandreDFM/header` |
| `discord-merger/` | `AlexandreDFM/DiscordMerger` |
| `printer-fool/` | `AlexandreDFM/PrinterFool` |

## License

MIT — see [LICENSE](LICENSE). It applies to every tool in this repository.
