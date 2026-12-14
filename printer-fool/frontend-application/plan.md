# HZTZPrinter Frontend — Plan

## Architecture

```
┌─────────────────────────────────────────────┐
│              Tauri v2 Shell                  │
│  ┌───────────────────────────────────────┐  │
│  │         Next.js (Static Export)        │  │
│  │                                        │  │
│  │  Dashboard │ Tickets │ Attendance      │  │
│  │  QR Gen    │ USB     │ Tests           │  │
│  │                                        │  │
│  │        ┌──────────────────┐            │  │
│  │        │   API Client     │            │  │
│  │        │  (fetch → HTTP)  │            │  │
│  │        └────────┬─────────┘            │  │
│  └─────────────────┼─────────────────────┘  │
│                    │                         │
└────────────────────┼─────────────────────────┘
                     │ HTTP (localhost:8360)
┌────────────────────┼─────────────────────────┐
│    Python Flask API (standalone process)      │
│                    │                          │
│   /api/health  /api/preview  /api/print       │
│   /api/attendance  /api/qr  /api/usb          │
│   /api/templates   /api/test                  │
│                    │                          │
│              USB (ESC/POS)                    │
│                    │                          │
│           ZJ-8360 Printer                     │
└───────────────────────────────────────────────┘
```

## How to run

### 1. Start the Python API server

```bash
cd HZTZPrinter
./run.sh serve
# Or: python fool_printer.py serve --port 8360
```

### 2. Start the Tauri dev server

```bash
cd HZTZPrinter/frontend-application
pnpm tauri:dev
```

This will:
- Start Next.js dev server on http://localhost:3000
- Open the Tauri window pointing to the dev server

### 3. Build for production

```bash
cd HZTZPrinter/frontend-application
pnpm tauri:build
```

This will:
- Build Next.js as static export (output: 'export' → ./out/)
- Bundle the Tauri app with the static files

## Tech stack

- **Tauri v2** — Desktop shell (Rust)
- **Next.js 16** — React framework (static export for production)
- **TypeScript** — Type safety
- **Tailwind CSS v4** — Utility-first CSS
- **shadcn/ui** — Component library
- **next-themes** — Dark/light/system mode
- **Custom i18n** — FR/EN with React context
- **Prettier** — Code formatting with Tailwind class sorting (4-space indent)

## Future: Managed Python Server

Currently, the Python API server must be started manually before using the Tauri app. A future improvement could have Tauri manage the Python server lifecycle:

### Option A: Tauri Sidecar

Tauri v2 supports sidecars — external binaries bundled with the app. We could:

1. Bundle the Python API as a PyInstaller/Nuitka executable
2. Configure it as a Tauri sidecar in `tauri.conf.json`
3. Start/stop it from Rust via `tauri::api::process::Command`
4. The frontend would always connect to the local API

```json
{
  "bundle": {
    "externalBin": ["binaries/hztzprinter-api"]
  }
}
```

Pros: Self-contained app, no Python installation needed
Cons: Larger bundle, platform-specific binaries

### Option B: Tauri Command (spawn from Rust)

Use a Tauri Rust command to spawn the Python process:

```rust
#[tauri::command]
fn start_api_server(port: u16) -> Result<(), String> {
    std::process::Command::new("python")
        .args(["fool_printer.py", "serve", "--port", &port.to_string()])
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}
```

Pros: Simple, uses existing Python installation
Cons: Requires Python to be installed

### Option C: Embedded Python (PyO3)

Use PyO3 to embed Python directly in the Rust binary:

Pros: No external Python needed, tight integration
Cons: Complex setup, large binary

### Recommendation

**Option A (Sidecar)** is recommended for production distribution. During development, keep the current manual approach (start Python API separately).

## API URL configuration

The API base URL defaults to `http://localhost:8360` and can be overridden:
- Via environment variable: `NEXT_PUBLIC_API_URL`
- The config is in `src/config/api.ts`

## Theming

- Dark/light/system mode via `next-themes`
- Color themes (neutral, blue, green, red, purple, orange) via CSS custom properties with `data-color-theme` attribute
- All theme colors are in `src/app/globals.css`
- Branding spaces: modify the sidebar header, logo area, and CSS variables in globals.css