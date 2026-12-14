# HZTZPrinter — Turborepo Integration Plan

## Why Turborepo?

If the project grows to include multiple packages (shared types, a separate CLI, a mobile app, etc.), Turborepo provides:

- **Task orchestration** — Run build/test/lint across packages in parallel
- **Caching** — Skip unchanged work with local and remote caching
- **Dependency graph** — Automatic topological ordering of tasks

## Proposed monorepo structure

```
hztzprinter/
├── turbo.json
├── package.json              # Root workspace config
├── pnpm-workspace.yaml
│
├── apps/
│   ├── desktop/              # Current frontend-application (Tauri + Next.js)
│   │   ├── package.json
│   │   ├── src-tauri/
│   │   └── src/
│   │
│   └── api/                  # Python API (not managed by pnpm, but can be
│       │                     #   orchestrated by Turbo via custom scripts)
│       ├── fool_printer.py
│       ├── src/
│       └── requirements.txt
│
├── packages/
│   ├── ui/                   # Shared shadcn components
│   │   ├── package.json
│   │   └── src/
│   │
│   ├── types/                # Shared TypeScript types
│   │   ├── package.json
│   │   └── src/
│   │
│   └── config/               # Shared ESLint, Prettier, Tailwind configs
│       ├── eslint/
│       ├── prettier/
│       └── tailwind/
│
└── tooling/
    └── scripts/              # Helper scripts (start-all, deploy, etc.)
```

## Configuration files

### `pnpm-workspace.yaml`

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

### `turbo.json`

```json
{
    "$schema": "https://turbo.build/schema.json",
    "globalDependencies": ["**/.env.*local"],
    "tasks": {
        "build": {
            "dependsOn": ["^build"],
            "outputs": [".next/**", "!.next/cache/**", "out/**"]
        },
        "dev": {
            "cache": false,
            "persistent": true
        },
        "lint": {
            "dependsOn": ["^build"]
        },
        "format": {},
        "tauri:dev": {
            "cache": false,
            "persistent": true,
            "dependsOn": ["^build"]
        },
        "tauri:build": {
            "dependsOn": ["build"],
            "outputs": ["src-tauri/target/**"]
        },
        "api:serve": {
            "cache": false,
            "persistent": true
        }
    }
}
```

### Root `package.json`

```json
{
    "name": "hztzprinter",
    "private": true,
    "scripts": {
        "dev": "turbo dev",
        "build": "turbo build",
        "lint": "turbo lint",
        "format": "turbo format",
        "dev:all": "turbo dev api:serve --parallel",
        "tauri:dev": "turbo tauri:dev",
        "tauri:build": "turbo tauri:build"
    },
    "devDependencies": {
        "turbo": "^2"
    }
}
```

## Orchestrating the Python API

Since the Python API isn't a Node.js package, we can still orchestrate it with Turbo:

### Option 1: Shell script in a package

Create `apps/api/package.json`:

```json
{
    "name": "@hztzprinter/api",
    "private": true,
    "scripts": {
        "dev": "python fool_printer.py serve --port 8360 --debug",
        "api:serve": "python fool_printer.py serve --port 8360"
    }
}
```

Then `turbo dev` will start both the Next.js dev server AND the Python API in parallel.

### Option 2: Root script

In the root package.json:

```json
{
    "scripts": {
        "dev:all": "concurrently \"turbo dev\" \"cd apps/api && python fool_printer.py serve\""
    }
}
```

## Migration steps

1. Create the monorepo structure
2. Move `frontend-application/` to `apps/desktop/`
3. Move the Python API files to `apps/api/`
4. Extract shared components to `packages/ui/`
5. Extract shared types to `packages/types/`
6. Extract shared configs to `packages/config/`
7. Set up `turbo.json` and root `package.json`
8. Update all import paths
9. Test `turbo dev` and `turbo build`

## Benefits after migration

| Before (current) | After (Turborepo) |
|---|---|
| Manual start of Python API + Tauri | `pnpm dev:all` starts everything |
| Shared code copied between projects | Shared packages with proper imports |
| No build caching | Turbo caches unchanged builds |
| Single app | Easy to add mobile/web apps |

## When to migrate

Migrate to Turborepo when:

- You need to share code between multiple frontend apps
- The project has more than 2-3 developers
- Build times become a bottleneck
- You want to add a separate web-only deployment

For now, the single `frontend-application` directory works well for the current scope.