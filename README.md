<div align="center">
  <img src="apps/web/public/logo.svg" alt="Consistency Council Logo" width="88" height="88" />
  <h1>Consistency Council</h1>
  <p>Multi-User-Webanwendung zur vertikalen Ausrichtung von Prinzipien, Vision, 90-Tage-OKRs, Wochenarchitektur und täglichen Gewohnheiten.</p>
  <p>
    <img src="https://img.shields.io/badge/Node.js-24_LTS-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node 24 LTS" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/Hono-API-E36002?style=flat-square" alt="Hono API" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/SQLite-WAL_+_Drizzle-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite WAL" />
    <img src="https://img.shields.io/badge/Docker-Caddy_2_HTTPS-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker + Caddy 2" />
  </p>
</div>

---

## Inhaltsverzeichnis

1. [Konzept: Was ist Vertical Coherence?](#1-konzept-was-ist-vertical-coherence)
2. [Benutzung der App](#2-benutzung-der-app)
3. [Zugangsschutz, Einladungen & Rollen (Zero-SMTP)](#3-zugangsschutz-einladungen--rollen-zero-smtp)
4. [Architektur & Tech-Stack](#4-architektur--tech-stack)
5. [Lokale Entwicklung](#5-lokale-entwicklung)
6. [Konfiguration (Umgebungsvariablen)](#6-konfiguration-umgebungsvariablen)
7. [Self-Hosting & VPS-Deployment (Docker Compose + Caddy 2)](#7-self-hosting--vps-deployment-docker-compose--caddy-2)
8. [Backups, Restore & Off-Site-Sicherung](#8-backups-restore--off-site-sicherung)
9. [Daten-Export & Import (inkl. Prototyp-Migration)](#9-daten-export--import-inkl-prototyp-migration)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. Konzept: Was ist Vertical Coherence?

Klassische Habit-Tracker zählen nur Streaks, zeigen aber nicht, **warum** eine Gewohnheit wichtig ist oder ob sie mit deiner realen Wochenzeit kollidiert. **Consistency Council** koppelt alle fünf Ebenen deklarativ und validiert sie streng (**„0 Waisen-Tasks“**):

| Ebene | Zweck | Beispiel |
| :--- | :--- | :--- |
| **Ebene 1 – Invarianten** | Unverhandelbare persönliche Leitplanken | *„Mindestens 2 Trainings/Woche, auch in Stressphasen“* |
| **Ebene 2 – Vision** | Langfristige Ausrichtung je Lebensbereich | *„Gesundheit & Energie“*, *„Lernen & Fokus“* |
| **Anti-Ziele (Nullsumme)** | Explizite Grenzen gegen Ablenkungen | *„Kein Social-Media-Scrolling > 20 Min. Mo–Fr“* |
| **Ebene 3 – 90-Tage-OKRs** | Priorisierte Objectives mit messbaren Key Results | `O1 → KR 1.1: 36 Workouts in 90 Tagen` |
| **Ebene 4 – Wochen-Architektur** | Zeitblöcke im Kalender, 1:1 verknüpft mit einem KR | `Mo 18:00–19:00 Workout (PHYSICAL · HIGH)` |
| **Ebene 5 – Atomare Habits** | Tägliche Check-ins mit Trigger, Aktion & Minimalversion (**MVE**) | `HAB-01 Workout (Voll: 45m / MVE: 15m zuhause)` |

### Eingebaute System-Gesetze
- **0 Waisen-Tasks:** Jedes Objective muss auf eine Vision, jedes Habit und jeder Wochenblock auf ein existierendes Key Result verweisen.
- **Überlappungsfreiheit & Gesetz 3 (Energie-Orthogonalität):** Keine überlappenden Kalenderblöcke; ein `HIGH`-Energy `DEEP_WORK`-Block darf nicht mit `< 15 Min.` Abstand auf einen `HIGH`-Energy `PHYSICAL`-Block folgen.
- **Gesetz 5 (70-%-Weekly-Debugger):** Fällt ein Habit im Weekly Review unter **70 %** Zielerreichung, erzwingt das System eine konkrete Ursache (`FRICTION`, `ENERGY_COLLISION` oder `GOAL_CONFLICT`) sowie einen **System-Patch** für die Folgewoche.

---

## 2. Benutzung der App

Nach der Anmeldung unter `/login` navigierst du über die obere Leiste (Klick, Drag auf der Nav-Pill oder Mausrad) durch fünf Hauptansichten:

### Heute (`/today`)
- **Täglicher Check-in:** Hake jedes Habit für den gewählten Tag als **`Voll` (`FULL`)**, **`Minimal` (`MVE` – Minimum Viable Effort für volle Tage)** oder **`Verpasst` (`MISSED`)** ab.
- **Auto-Backfill:** Vergangene, ungeloggte Tage im aktuellen Zyklus werden zeitzonenbewusst automatisch als `MISSED` nachgetragen, damit die Telemetrie ehrlich bleibt (nachträgliche manuelle Korrektur ist jederzeit möglich).
- **Wochenpunkte & Streaks:** Jede Karte zeigt die 7-Tage-Leiste (Mo–So), deinen aktuellen Streak sowie Trigger/MVE im aufklappbaren Info-Drawer.
- **Anti-Ziele:** Ein Schalter pro Anti-Ziel dokumentiert täglich `Sauber` vs. `Verstoß`.
- **Habit-Verwaltung:** Über das Drei-Punkte-Menü (`⋮`) oder `+ Habit` kannst du Habits direkt anlegen, bearbeiten oder löschen.

### Woche (`/week`)
- **Interaktives 15-Minuten-Kalenderraster (07:00–22:30):**
  - **Drag & Drop:** Zeitblöcke per Ziehen auf andere Tage oder Uhrzeiten verschieben (15-Min.-Snap).
  - **Live-Validierung:** Überlappungen und Verstöße gegen die Energie-Orthogonalität werden sofort visuell rückgemeldet.
  - **Klick auf freien Slot / Block:** Neuen Block anlegen oder bestehenden Block bearbeiten/duplizieren/löschen.
  - **Vergangenheits-Schutz:** Vergangene Tage der laufenden Woche sind abgedunkelt und geschützt (bei Bedarf per Schloss-Icon entsperrbar).
  - **Status-Badges:** Zeigt direkt am Block, ob das verknüpfte Habit an diesem Tag als `FULL`, `MVE` oder `MISS` geloggt wurde.

### Kohärenz (`/coherence`)
- Zeigt deine **Invarianten**, **Visionen** und den vollständigen **Kohärenz-Graph** (`Objective → Key Result → Habits`).
- **YAML-Editor mit Dry-Run:** Bearbeite deine komplette `SystemSpec` als YAML 1.2, teste Änderungen gefahrlos per **Dry-Run** und speichere validiert in der Datenbank.
- **Revisions-Historie:** Jede Speicherung legt automatisch eine eigene Revision in `user_spec_revisions` an.
- **Export & Import:** Komplettes JSON-Backup herunterladen oder bestehende YAML-/JSON-Daten importieren.

### Review (`/review`)
- **Wöchentliche Telemetrie:** Berechnet Wochenquote je Habit, Gesamtschnitt, Anti-Ziel-Verstöße sowie deine konfigurierbare **Primär-Invariante** (z. B. Sport-Minimum).
- **70-%-Debugger:** Für jedes Habit `< 70 %` wählst du eine Ursache (`FRICTION`, `ENERGY_COLLISION`, `GOAL_CONFLICT`) und formulierst einen konkreten System-Patch (mind. 5 Zeichen).
- **Patch-Lifecycle:** Erstellte System-Patches lassen sich im Patch-Log von **`OPEN` → `APPLIED` → `VERIFIED`** nachverfolgen.

### OKRs (`/okrs`) & Analyse-Modal
- **90-Tage-Fortschritt:** Fortschrittsbalken pro Objective und Key Result inkl. inline KR-Bearbeitung.
- **Trend-Chart & Review-Historie:** Wöchentliche Quoten gegen die 70-%-Schwelle sowie Archiv aller eingereichten Weekly Reviews.
- **Schwebendes Analyse-Modal (`Analyse`-Button unten rechts):**
  - Ausführungs-Qualität (`FULL` / `MVE` / `MISSED` Donut)
  - Fokus-Allokation nach Objective-Priorität
  - 14-Tage-Konsistenzkurve
  - Habit-Ranking

### Einstellungen & PWA
- **Profil-Einstellungen (`⚙`-Button oben rechts):** Anzeigename, Sprache (**Deutsch `de`**, **English `en`**, **Español `es`**) und **IANA-Zeitzone** (z. B. `Europe/Berlin`) jederzeit änderbar.
- **App-Installation (PWA):** Die Web-App bringt ein `manifest.webmanifest` samt Icons mit und lässt sich im Smartphone- oder Desktop-Browser als eigenständige App zum Startbildschirm hinzufügen.

---

## 3. Zugangsschutz, Einladungen & Rollen (Zero-SMTP)

Consistency Council ist für den **privaten Friends-&-Family-Betrieb im öffentlichen Internet** konzipiert — ohne Drittanbieter-Auth und ohne E-Mail-Server (SMTP):

- **Kein offener Public-Signup & kein Gast-Modus:** Registrierungen sind ausschließlich mit einem gültigen Einladungscode möglich.
- **Single-Use-Einladungslinks (`/admin/invites`):**
  - Admins erzeugen kryptografische Einladungen (256-Bit-Token, nur SHA-256-gehasht in SQLite gespeichert) mit Notiz, Laufzeit, optionaler **E-Mail-Bindung** (`allowedEmail`) und Nutzungszahl (Standard `1`).
  - Der erzeugte Link (`https://deine-domain.de/register?code=...`) wird einmalig angezeigt und per Messenger (Signal, WhatsApp etc.) geteilt.
- **Einmal-Passwort-Reset ohne Mailserver:**
  - Vergisst jemand sein Passwort, erzeugt der Admin unter `/admin/invites` einen einmaligen Reset-Link (24 h gültig). Beim Einlösen unter `/reset-password` werden alle alten Sessions sofort invalidiert.
- **Strikte Mandantentrennung & Datenschutz:**
  - Jede API-Anfrage identifiziert Nutzer ausschließlich über serverseitige `HttpOnly`-Session-Cookies (`SameSite=Lax`, `Secure` in Produktion).
  - Auch Admins sehen in der Mitgliederverwaltung **nur Account-Metadaten** — niemals fremde Habit-Logs, Notizen oder Specs.
- **Brute-Force- & Web-Schutz:** Passwörter ≥ 12 Zeichen (`scrypt` mit 16-Byte-Salt), Rate-Limiting auf Login/Register/Invite-Check/Reset, Origin-CSRF-Prüfung und Security-Header.

---

## 4. Architektur & Tech-Stack

```text
consistency-council/
├── packages/contracts/   # Single Source of Truth: Zod-v4-Schemas, Kohärenz-Gesetze, YAML 1.2, API-DTOs
├── apps/api/             # Hono REST-API + Drizzle ORM + SQLite (WAL) + Static SPA Serving
├── apps/web/             # React 19 + Vite 8 + React Router + TanStack Query + Tailwind CSS v4
├── apps/site/            # Eigenständige statische Produkt-Website (DE/EN/ES, interaktive Vorschau)
├── deploy/               # Caddyfile (Auto-HTTPS), backup.Dockerfile, backup.sh & restore.sh
├── Dockerfile            # Multi-Stage Build (Node 24 slim, Non-Root USER node)
├── docker-compose.yml    # Production Stack: Caddy 2 + App + Backup Sidecar
└── GEMINI.md             # Verbindliche Architektur-, Strict-TS- & Security-Regeln
```

---

## 5. Lokale Entwicklung

**Voraussetzung:** Node.js `>= 24` (npm `>= 11`).

```bash
# 1. Abhängigkeiten installieren & Contracts bauen
npm install
npm run build:contracts

# 2. Ersten Admin-Account anlegen (Passwort >= 12 Zeichen; einfache Anführungszeichen bei '$')
npm run bootstrap-admin --workspace=@coherence/api -- \
  --username luis \
  --display-name "Luis" \
  --password 'dein-sicheres-passwort'

# 3. Backend (:3000) & Frontend (:5173 mit /api-Proxy) in zwei Terminals starten
npm run dev:api
npm run dev:web
```

Öffne anschließend **`http://localhost:5173`** im Browser.

### Eigenständige Produkt-Website (`apps/site`)

Die Marketing- und Informationsseite liegt als rein statischer Build unter `apps/site` (DE / EN / ES, Dark/Light/System-Theme, interaktive Client-Vorschau ohne Backend-Abhängigkeit):

```bash
# Entwicklungsserver unter http://localhost:5174 starten
npm run dev:site

# Statischen Build nach apps/site/dist erzeugen (z. B. für GitHub Pages / Cloudflare Pages / eigene Domain)
VITE_APP_URL=https://app.deine-domain.de npm run build:site
```

- `VITE_APP_URL` verknüpft Login- und Einladungscode-Links direkt mit deiner laufenden App-Instanz (Vorlage: [`apps/site/.env.example`](apps/site/.env.example)).
- `VITE_SITE_BASE` ist standardmäßig `./`, sodass `apps/site/dist` sowohl unter einer Root-Domain als auch unter Subpfaden (z. B. GitHub Pages) ohne Anpassung funktioniert.
- **GitHub Pages (automatisches Deployment):** Der Workflow [`.github/workflows/deploy-site.yml`](.github/workflows/deploy-site.yml) baut `apps/site` bei Änderungen auf `main` (oder manuell per `workflow_dispatch`) und deployt nach GitHub Pages. Einmalig in GitHub unter **Settings → Pages → Build and deployment → Source: `GitHub Actions`** aktivieren; die App-URL lässt sich optional über die Repository-Variable `SITE_APP_URL` überschreiben (Standard: `https://consistency-council.duckdns.org`).

### Qualitätssicherung & Skripte
| Befehl | Zweck |
| :--- | :--- |
| `npm run verify` | Vollständiges Gate: `typecheck` + `lint` (Biome) + `test` (Vitest) + `build` |
| `npm run test` | Alle Unit-, API-Integrations-, IDOR-, E2E- & UI-Tests ausführen |
| `npm run lint` / `npm run format` | Code-Stil & Import-Sortierung via Biome prüfen / korrigieren |
| `npm run db:generate` | Neue Drizzle-SQL-Migration aus `apps/api/src/db/schema.ts` erzeugen |

---

## 6. Konfiguration (Umgebungsvariablen)

Vorlage: [`.env.example`](.env.example). Für den Betrieb als `.env` im Projekt-Root anlegen:

| Variable | Beispiel / Default | Bedeutung |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Laufzeitmodus (`development`, `test`, `production`) |
| `PORT` | `3000` | Interner HTTP-Port des App-Containers |
| `APP_DOMAIN` | `coherence.example.com` | Öffentliche Domain für Caddy 2 (Auto-HTTPS via Let's Encrypt) |
| `APP_ORIGIN` | `https://coherence.example.com` | Erlaubter `Origin` für CSRF-Schutz auf mutierenden Requests |
| `DATABASE_PATH` | `/data/coherence.db` | Pfad zur SQLite-Datei im persistenten Volume |
| `SESSION_TTL_DAYS` | `30` | Gültigkeitsdauer von Login-Sessions in Tagen |
| `COOKIE_SECURE` | `true` | `Secure`-Flag auf Session-Cookies (`false` nur für lokales HTTP) |
| `TRUST_PROXY` | `true` | Vertraut `X-Forwarded-For` hinter Caddy (für genaues Rate-Limiting) |
| `TZ` | `Europe/Berlin` | Container-Zeitzone (u. a. für den 03:00-Uhr-Backup-Cron) |
| `BACKUP_RETENTION_DAILY` | `14` | Anzahl aufbewahrter täglicher Backups |
| `BACKUP_RETENTION_WEEKLY` | `8` | Anzahl aufbewahrter Sonntags-Backups |

---

## 7. Self-Hosting & VPS-Deployment (Docker Compose + Caddy 2)

Die Anwendung läuft komfortabel auf einem kleinen Linux-VPS (z. B. **2 vCPU / 2–4 GB RAM**, Debian/Ubuntu, ab ~4–5 €/Monat).

### Schritt 1: DNS & Server-Grundabsicherung
1. Setze bei deinem Domain-Anbieter einen **`A`-Record** (und optional `AAAA`-Record) für `APP_DOMAIN` auf die öffentliche IP deines Servers.
2. Richte auf dem VPS Firewall, Updates und Docker ein:
   ```bash
   sudo apt update && sudo apt upgrade -y
   sudo apt install -y ufw unattended-upgrades git curl
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw allow 443/udp
   sudo ufw enable
   ```
3. Installiere Docker Engine & das Compose-Plugin (offizielle Docker-Doku für Debian/Ubuntu).

### Schritt 2: Repository klonen & `.env` konfigurieren
```bash
git clone git@github.com:luiswesinger/consistency-council.git
cd consistency-council
cp .env.example .env
nano .env
```
Passe mindestens **`APP_DOMAIN`** und **`APP_ORIGIN`** an (z. B. `APP_DOMAIN=coherence.deine-domain.de` und `APP_ORIGIN=https://coherence.deine-domain.de`).

### Schritt 3: Stack bauen & starten
```bash
docker compose up -d --build
```
- **Caddy 2** öffnet Ports `80`/`443` und holt automatisch das Let's-Encrypt-TLS-Zertifikat.
- **App** läuft isoliert im internen Docker-Netz als Non-Root-User (`node`), führt beim Start automatisch Drizzle-Migrationen aus und stellt API + Frontend bereit.
- **Backup** sichert jede Nacht um `03:00` die SQLite-Datenbank nach `./backups/`.

Status prüfen:
```bash
docker compose ps
docker compose logs -f caddy app
```

### Schritt 4: Ersten Admin-Account anlegen
```bash
docker compose exec app node apps/api/dist/modules/auth/bootstrap-admin.js \
  --username luis \
  --display-name "Luis" \
  --password 'dein-langes-sicheres-passwort'
```
Danach `https://<deine-domain>` im Browser öffnen, anmelden und unter `/admin/invites` die ersten Einladungslinks für Freunde & Familie erstellen.

### Updates einspielen
```bash
git pull origin main
docker compose up -d --build
```
Bestehende Daten im Volume `coherence_data` bleiben erhalten; neue DB-Migrationen laufen beim Container-Start automatisch durch.

### Lokaler Docker-Probelauf (ohne Domain/HTTPS)
```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
# Erreichbar unter http://127.0.0.1:3000
```

---

## 8. Backups, Restore & Off-Site-Sicherung

Da SQLite im **WAL-Modus** läuft, kopiert `deploy/scripts/backup.sh` niemals roh mit `cp`, sondern nutzt die offizielle Online-Backup-API (`.backup`), prüft anschließend `PRAGMA integrity_check;` und komprimiert nach `./backups/daily/` und `./backups/weekly/`.

**Manuelles Backup sofort auslösen:**
```bash
docker compose exec backup /usr/local/bin/backup.sh
```

**Backup wiederherstellen:**
```bash
docker compose stop app
docker compose run --rm --entrypoint /bin/bash backup \
  -c "/usr/local/bin/restore.sh /backups/daily/<dateiname>.db.gz /data/coherence.db"
docker compose start app
```
`restore.sh` verifiziert vor dem Austausch die Integrität, entfernt alte `-wal`/`-shm`-Dateien und erhält die Datei-Ownership für den Non-Root-User `node`.

**Empfehlung für Off-Site-Backups:** Synchronisiere `./backups/` per Cronjob/systemd-Timer mit `rclone` (verschlüsselt) auf eine externe Storage Box oder S3-kompatiblen Speicher, damit selbst ein kompletter Server-Ausfall keinen Datenverlust verursacht.

---

## 9. Daten-Export & Import (inkl. Prototyp-Migration)

- **Export (`GET /api/export`):** Jeder Nutzer kann seine komplette `SystemSpec`, Daily-Logs, Anti-Goal-Logs, Weekly Reviews und System-Patches jederzeit als JSON (`exportVersion: "2.0"`) herunterladen.
- **Import (`POST /api/import`):** Unterstützt sowohl v2.0-Backups als auch **Legacy-JSON-Exporte (`v0.1.0`)** und **`system_spec.yaml`-Dateien** aus dem Vorgänger-Prototyp `coherence-tracker` (Felder wie `academic_load_hours_per_week`, `master_exploration_note` und `selfcare_completed` werden automatisch gemappt).

---

## 10. Troubleshooting

- **Passwort im CLI wird abgeschnitten (`Password must be at least 12 characters`):** Passwörter mit `$` in Bash immer in **einfache Anführungszeichen `'...'`** setzen, damit die Shell keine Variablen expandiert.
- **`403 FORBIDDEN (Cross-origin mutation rejected)`:** `APP_ORIGIN` in `.env` muss exakt mit Protokoll + Domain im Browser übereinstimmen (z. B. `https://coherence.deine-domain.de`, ohne abschließenden Slash).
- **Login-Cookie wird lokal nicht gespeichert:** Bei lokalem HTTP (ohne HTTPS) muss `COOKIE_SECURE=false` gesetzt sein.
- **Let's-Encrypt-Zertifikat wird von Caddy nicht ausgestellt:** Prüfen, ob DNS `A`-Record bereits auf die VPS-IP zeigt und Ports `80` + `443` in `ufw` sowie beim Hoster (Cloud-Firewall) geöffnet sind.
