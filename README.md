<div align="center">
  <img src="apps/web/public/logo.svg" alt="Consistency Council" width="72" height="72" />
  <h1>Consistency Council</h1>
  <p>Vertikale Kohärenz von Prinzipien über 90-Tage-OKRs bis zum täglichen Habit.</p>
  <p>
    <a href="https://luiswesinger.github.io/consistency-council/">Website &amp; Live-Vorschau</a> ·
    <a href=".env.example">App-Konfiguration</a> ·
    <a href="apps/site/.env.example">Website-Konfiguration</a> ·
    <a href="GEMINI.md">Architektur</a>
  </p>
</div>

---

## Warum Consistency Council?

- **5-Ebenen-Kohärenz (`0 Waisen-Tasks`):** Invarianten → Vision → 90-Tage-OKRs → Wochenblöcke → tägliche Habits.
- **MVE & Anti-Ziele:** Minimalversion (**MVE**) hält Streaks an vollen Tagen am Leben; Anti-Ziele schützen vor Fokus-Leaks.
- **Eingebaute Leitplanken:** Energie-Orthogonalität (`≥ 15 Min.` Abstand) im Wochenraster und ein automatischer **70-%-Weekly-Debugger** mit System-Patches.
- **Privat & fokussiert:** Invite-Only ohne Mailserver (**Zero-SMTP**), strikte Mandantentrennung, PWA-tauglich, **DE / EN / ES** und Dark/Light-Theme.

---

## Lokal starten

Voraussetzung: Node.js `>= 24`.

```bash
npm install
npm run build:contracts

npm run bootstrap-admin --workspace=@coherence/api -- \
  --username luis \
  --display-name "Luis" \
  --password 'dein-sicheres-passwort'

npm run dev:api   # API auf http://localhost:3000
npm run dev:web   # App auf http://localhost:5173
npm run dev:site  # Website auf http://localhost:5174
```

---

## Self-Hosting (Docker + Caddy 2)

```bash
cp .env.example .env   # APP_DOMAIN & APP_ORIGIN anpassen
docker compose up -d --build

docker compose exec app node apps/api/dist/modules/auth/bootstrap-admin.js \
  --username luis \
  --display-name "Luis" \
  --password 'dein-sicheres-passwort'
```

Nächtliche SQLite-WAL-Backups laufen automatisch über [`deploy/scripts/backup.sh`](deploy/scripts/backup.sh) (Wiederherstellung per [`deploy/scripts/restore.sh`](deploy/scripts/restore.sh)).

---

## Monorepo & Website

- `packages/contracts` — Zod-Schemas, Validierungsgesetze, YAML 1.2 & API-Typen
- `apps/api` — Hono REST-API, Drizzle ORM & SQLite (WAL)
- `apps/web` — React 19 App inkl. PWA-Check-in, Kalender, OKRs & Analytics
- `apps/site` — Statische Produkt-Website, automatisch auf GitHub Pages via [`.github/workflows/deploy-site.yml`](.github/workflows/deploy-site.yml)
- `deploy` — Caddy 2 (Auto-HTTPS) & Backup-Sidecar

| Befehl | Zweck |
| :--- | :--- |
| `npm run verify` | Typecheck, Biome Lint, alle Tests & Production-Builds |
| `npm run test` | Alle Test-Suites ausführen |
| `npm run dev:site` | Lokale Vorschau der Website (`:5174`) |
| `npm run build:site` | Statischen Website-Build (`apps/site/dist`) erzeugen |
