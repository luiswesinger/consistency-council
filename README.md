<div align="center">
  <img src="apps/web/public/logo.svg" alt="Consistency Council" width="72" height="72" />
  <h1>Consistency Council</h1>
  <p>Vertical coherence from core principles and 90-day OKRs down to daily atomic habits.</p>
  <p>
    <a href="https://luiswesinger.github.io/consistency-council/">Website &amp; Live Preview</a> ·
    <a href=".env.example">App Config</a> ·
    <a href="apps/site/.env.example">Website Config</a> ·
    <a href="GEMINI.md">Architecture</a> ·
    <a href="LICENSE">License (AGPL-3.0)</a>
  </p>
</div>

---

## Why Consistency Council?

- **5-Layer Vertical Coherence (`0 Orphan Tasks`):** Invariants → Vision → 90-day OKRs → Weekly blocks → Daily habits.
- **MVE & Anti-Goals:** Minimum Viable Effort (**MVE**) keeps streaks intact on busy days; Anti-Goals block focus leaks.
- **Built-in Guardrails:** Energy orthogonality (`≥ 15 min` buffer) in the weekly schedule and a mandatory **70% Weekly Debugger** with System-Patches.
- **Private by Design:** Invite-only without an email server (**Zero-SMTP**), strict multi-tenancy, PWA-ready, **DE / EN / ES**, and Dark/Light theme.

---

## Local Development

Requires Node.js `>= 24`.

```bash
npm install
npm run build:contracts

npm run bootstrap-admin --workspace=@coherence/api -- \
  --username luis \
  --display-name "Luis" \
  --password 'your-strong-password'

npm run dev:api   # API at http://localhost:3000
npm run dev:web   # App at http://localhost:5173
npm run dev:site  # Website at http://localhost:5174
```

---

## Self-Hosting (Docker + Caddy 2)

```bash
cp .env.example .env   # Configure APP_DOMAIN & APP_ORIGIN
docker compose up -d --build

docker compose exec app node apps/api/dist/modules/auth/bootstrap-admin.js \
  --username luis \
  --display-name "Luis" \
  --password 'your-strong-password'
```

Nightly SQLite WAL backups run automatically via [`deploy/scripts/backup.sh`](deploy/scripts/backup.sh) (restore with [`deploy/scripts/restore.sh`](deploy/scripts/restore.sh)).

---

## Monorepo & Website

- `packages/contracts` — Zod schemas, validation laws, YAML 1.2 & API types
- `apps/api` — Hono REST API, Drizzle ORM & SQLite (WAL)
- `apps/web` — React 19 app with PWA check-in, calendar, OKRs & analytics
- `apps/site` — Static product website, deployed to GitHub Pages via [`.github/workflows/deploy-site.yml`](.github/workflows/deploy-site.yml)
- `deploy` — Caddy 2 (auto-HTTPS) & backup sidecar

| Command | Purpose |
| :--- | :--- |
| `npm run verify` | Typecheck, Biome lint, all tests & production builds |
| `npm run test` | Run all test suites |
| `npm run dev:site` | Local website preview (`:5174`) |
| `npm run build:site` | Build static website bundle (`apps/site/dist`) |

---

## License

Copyright (C) 2026 Luis Wesinger — Licensed under the [GNU AGPLv3 or later](LICENSE) (`AGPL-3.0-or-later`).
