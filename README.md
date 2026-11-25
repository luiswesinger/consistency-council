# Coherence Tracker

Multi-User Fullstack-TypeScript-Webanwendung zur vertikalen Ausrichtung von **Prinzipien (Invariants)**, **Vision**, **90-Tage-OKRs**, **Wochen-Architektur** und **täglichen atomaren Gewohnheiten** (5-Layer Vertical Coherence) — optimiert für schlankes Self-Hosting (Friends & Family Only, Invite-Only, Zero-SMTP).

---

## Architektur & Stack

- **Monorepo (`npm workspaces`, Node 24 LTS, Strict TypeScript):**
  - `packages/contracts` (`@coherence/contracts`): Zod-v4-Schemas, Vertical-Coherence-Validatoren (0 Waisen-Tasks, Zeit-Überlappung, Gesetz 3 Energie-Orthogonalität, Gesetz 5 70-%-Debugger), YAML-1.2-Parser und API-Contracts.
  - `apps/api` (`@coherence/api`): Hono REST-API, SQLite (WAL-Modus, `PRAGMA foreign_keys = ON`) + Drizzle ORM, `node:crypto` `scrypt`-Passwort-Hashing, Opaque `HttpOnly`-Sessions, Rate-Limiting, CSRF-Origin-Prüfung.
  - `apps/web` (`@coherence/web`): React 19, Vite 8, React Router, TanStack Query, Tailwind CSS v4 (Liquid-Glass Dark Mode), DE / EN / ES-Lokalisierung & PWA-Manifest.
- **Deployment:** Docker Compose mit **Caddy 2** (Auto-HTTPS via Let's Encrypt) und täglichem **SQLite-WAL-Backup-Sidecar** (`deploy/scripts/backup.sh` + `restore.sh`).

---

## Lokale Entwicklung (Node >= 24)

1. **Abhängigkeiten installieren & Contracts bauen:**
   ```bash
   npm install
   npm run build:contracts
   ```

2. **Ersten Admin-Account anlegen** *(Invite-Only, Passwort mindestens 12 Zeichen; bei `$` einfache Anführungszeichen `'...'` nutzen)*:
   ```bash
   npm run bootstrap-admin --workspace=@coherence/api -- \
     --username luis \
     --display-name "Luis" \
     --password 'dein-sicheres-passwort'
   ```

3. **API (`:3000`) und Frontend (`:5173`) starten:**
   ```bash
   npm run dev:api
   npm run dev:web
   ```
   Im Browser `http://localhost:5173` öffnen.

4. **Qualitäts-Gate ausführen:**
   ```bash
   npm run verify
   ```

---

## Self-Hosting auf einem Linux-VPS (Docker Compose + Caddy 2)

### 1. Vorbereitung auf dem Server
- SSH-Key-Only-Login, Firewall (`ufw`) nur für Ports `22`, `80` und `443`, `unattended-upgrades`.
- DNS `A`/`AAAA`-Record für deine Domain auf die Server-IP setzen.

### 2. Konfiguration & Start
```bash
cp .env.example .env
# In .env mindestens APP_DOMAIN und APP_ORIGIN auf deine echte Domain setzen
docker compose up -d --build
```
Caddy beschafft und verlängert das Let's-Encrypt-TLS-Zertifikat automatisch.

*(Für einen lokalen Docker-Probelauf ohne HTTPS/Domain auf `http://127.0.0.1:3000`:)*
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

### 3. Admin-Account im Container anlegen
```bash
docker compose exec app node apps/api/dist/modules/auth/bootstrap-admin.js \
  --username luis \
  --display-name "Luis" \
  --password 'dein-sicheres-passwort'
```

### 4. Freunde & Familie einladen (Zero-SMTP)
- Als Admin unter `/admin/invites` einen **Single-Use-Einladungslink** erzeugen (optional an eine feste E-Mail-Adresse gebunden) und per Messenger teilen.
- Bei vergessenem Passwort generiert der Admin unter `/admin/invites` einen **einmaligen Passwort-Reset-Link** (24 h gültig, invalidiert alle alten Sessions).

---

## Backups, Restore & Prototyp-Migration

### Automatische Backups
Der `backup`-Service führt täglich um 03:00 Uhr atomare SQLite-Online-Backups (`.backup` + `PRAGMA integrity_check`) nach `./backups/daily/` (Standard: 14 Tage) und sonntags nach `./backups/weekly/` (Standard: 8 Wochen) aus.

Manueller Backup-Lauf:
```bash
docker compose exec backup /usr/local/bin/backup.sh
```

### Wiederherstellung
```bash
docker compose stop app
docker compose run --rm --entrypoint /bin/bash backup \
  -c "/usr/local/bin/restore.sh /backups/daily/<datei>.db.gz /data/coherence.db"
docker compose start app
```

*(Empfehlung für Off-Site-Schutz: Den Host-Ordner `./backups/` per `rclone` oder `borg` verschlüsselt auf eine externe Storage Box / S3-Bucket synchronisieren.)*

### Import aus dem Prototyp (`../coherence-tracker`)
Bestehende JSON-Backups oder `system_spec.yaml`-Dateien aus dem Vorgänger-Prototyp können nach dem Login direkt unter **Kohärenz** (`/coherence`) oder **OKRs** (`/okrs`) über **Import** (`POST /api/import`) übernommen werden.
