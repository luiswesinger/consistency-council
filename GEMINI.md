# Consistency Council – Verbindliche Projekt- & Architektur-Regeln (`GEMINI.md`)

Dieses Dokument definiert die verbindlichen Regeln für Architektur, Typsicherheit, Namenskonventionen, Ordner-Zuständigkeiten (File Ownership für parallele Git-Worktrees), Security-Baselines und Test-Pflichten im Repository `consistency-council`.

---

## 1. Projekt-Überblick & Architektur-Prinzipien

**Consistency Council** ist eine Multi-User-Fullstack-TypeScript-Webanwendung zur vertikalen Ausrichtung von Prinzipien, Visionen, 90-Tage-OKRs, Wochenarchitektur und täglichen atomaren Gewohnheiten (5-Layer Vertical Coherence).

### Unverrückbare Architektur-Prinzipien
1. **Contract-First (Single Source of Truth):**
   - Sämtliche Domänen-Schemas, Validierungsgesetze und API Request/Response DTOs liegen ausschließlich in `@coherence/contracts` (`packages/contracts`).
   - Backend (`apps/api`) und Frontend (`apps/web`) importieren Typen, Zod-Schemas und Routen-Konstanten ausschließlich aus `@coherence/contracts`. Doppelte Type-Definitionen sind verboten.
2. **Pure Domain Engine:**
   - Kohärenz-Validierung (0 Waisen-Tasks, Zeit-Überlappung, Gesetz 3 Energie-Orthogonalität, Gesetz 5 70-%-Debugger) sowie Telemetrie-Berechnungen (Streaks, Wochenquoten, Backfill, OKR-Fortschritt) sind reine, deterministische Funktionen ohne HTTP- oder globale Zustandsabhängigkeiten.
3. **Strikte Mandantentrennung (Multi-Tenancy / Anti-IDOR):**
   - Kein `X-Profile-Id`-Header, kein öffentliches Nutzer-Listing, kein Gast-/Demo-Zugang.
   - `userId` wird auf geschützten Routen **ausschließlich** über `requireAuth` aus der serverseitig validierten Session ermittelt.
   - Jede DB-Repository-Methode für nutzerbezogene Daten **muss** `userId: string` als ersten Pflichtparameter akzeptieren und jede SQL-Abfrage strikt mit `WHERE user_id = ?` eingrenzen.
4. **Keine geteilten Host-Dateischreibvorgänge:**
   - Alle Nutzer-Spezifikationen (`user_specs`), Revisionen (`user_spec_revisions`) und Logs liegen ausschließlich in der SQLite-Datenbank (WAL-Modus, `PRAGMA foreign_keys = ON`). Niemals globale YAML-Dateien auf dem Server überschreiben.
5. **Schlanke HTTP-Handler & Repository-Trennung:**
   - HTTP-Handler (`routes.ts`) übernehmen nur: Auth-Middleware, Input-Validierung via Zod, Aufruf des `Service` und gemappte HTTP-Response. Keine rohen SQL-Queries in Routen oder Services.

---

## 2. TypeScript-Strict-Regeln

Alle Pakete erben von `tsconfig.base.json`. Folgende Compiler-Optionen sind **verbindlich** und dürfen niemals aufgeweicht werden:
- `"strict": true`
- `"noUncheckedIndexedAccess": true`
- `"exactOptionalPropertyTypes": true`
- `"noImplicitOverride": true`
- `"noFallthroughCasesInSwitch": true`
- `"noUnusedLocals": true`
- `"noUnusedParameters": true`
- `"verbatimModuleSyntax": true`
- `"isolatedModules": true`

### Verbindliche Code-Regeln
- **Kein `any`**: Verwende `unknown` und narrowe über Zod oder Type Guards.
- **Keine Suppression-Kommentare**: `@ts-ignore`, `@ts-expect-error` und `eslint-disable`/`biome-ignore` ohne begründete Ausnahmefreigabe durch den Coordinator sind untersagt.
- **Keine unsicheren Type-Assertions (`as Foo`)** auf externen Inputs (Request-Body, Query, Params, `JSON.parse`, `YAML.parse`, Env-Variablen). Externe Daten werden **immer** durch ein Zod-Schema geparst.
- **ESM überall (`"type": "module"`)**: In `packages/contracts` und `apps/api` gilt `"module": "NodeNext"` / `"moduleResolution": "NodeNext"`; relative Imports **müssen** mit `.js` enden (z. B. `import { env } from "./config/env.js";`).
- **Typ-only Imports**: Wegen `verbatimModuleSyntax: true` müssen reine Typ-Imports explizit `import type { ... }` verwenden.

---

## 3. Naming-Conventions

| Bereich | Konvention | Beispiel |
| :--- | :--- | :--- |
| **Dateinamen (TS/Non-Component)** | `kebab-case.ts` | `rate-limit.ts`, `spec.schema.ts`, `api-client.ts` |
| **React-Komponenten** | `PascalCase.tsx` | `ModuleStub.tsx`, `HabitCard.tsx` |
| **Test-Dateien** | `<name>.test.ts(x)` neben Code | `spec.schema.test.ts`, `auth.test.ts` |
| **Typen, Interfaces, Klassen** | `PascalCase` | `AuthUser`, `AppError`, `TrackingRepository` |
| **Funktionen & Variablen** | `camelCase` | `computeHabitStreak`, `createAuthRoutes` |
| **Konstanten & Route-Maps** | `UPPER_SNAKE_CASE` | `AUTH_ROUTES`, `SESSION_COOKIE_NAME` |
| **Zod-Schemas + abgeleitete Typen** | `<Name>Schema` + `<Name>` | `export const LoginRequestSchema = ...; export type LoginRequest = z.infer<typeof LoginRequestSchema>;` |
| **Datenbank-Tabellen & Spalten** | `snake_case` | `daily_logs`, `password_hash`, `is_auto_missed` |
| **JSON API DTOs & Envelopes** | `camelCase` | `displayName`, `ratePct`, `weeklySummary` |
| **SystemSpec (YAML & JSON Spec)** | `snake_case` (Prototyp-kompatibel) | `system_state`, `atomic_habits`, `parent_kr`, `weekly_schedule` |

---

## 4. Ordner-Zuständigkeiten (File Ownership für parallele Git-Worktrees)

Um Merge-Konflikte bei paralleler Entwicklung über Git-Worktrees vollständig auszuschließen, gelten harte Schreibgrenzen:

| Eigentümer / Worktree | Exklusiv zugewiesene Pfade | Gesperrt / Darf NICHT verändert werden |
| :--- | :--- | :--- |
| **Coordinator (Phase 4 & Contract-PRs)** | `GEMINI.md`, Root-Configs (`package.json`, `tsconfig.base.json`, `biome.json`, `.env.example`), `Dockerfile`, `docker-compose*.yml`, `deploy/**`, `packages/contracts/**`, `apps/api/src/{index,app}.ts`, `apps/api/src/{config,db,shared}/**`, `apps/web/src/{main,App}.tsx`, `apps/web/src/{lib,styles,components/ui}/**` | Fachlogik in `modules/*` und `features/*` (außer Stubs in Phase 4) |
| **Worktree A (`feat/auth-invites`)** | `apps/api/src/modules/auth/**`, `apps/web/src/features/auth/**` | Alle anderen Module, `packages/contracts/**`, `apps/api/src/db/schema.ts`, Root/Docker |
| **Worktree B (`feat/tracking-engine`)** | `apps/api/src/modules/tracking/**`, `apps/web/src/features/tracking/**` | Alle anderen Module, `packages/contracts/**`, `apps/api/src/db/schema.ts`, Root/Docker |
| **Worktree C (`feat/dashboard-analytics`)** | `apps/api/src/modules/analytics/**`, `apps/web/src/features/dashboard/**` | Alle anderen Module, `packages/contracts/**`, `apps/api/src/db/schema.ts`, Root/Docker |

### Eskalationsregel für Sub-Agenten
- Ein Worktree-Agent darf **niemals** außerhalb seiner zugewiesenen Ordner schreiben.
- Wird ein neues DB-Feld, ein neuer Contract-Typ oder eine gemeinsame UI-Komponente benötigt, stoppt der Agent und meldet die gewünschte Schnittstellen-Änderung an den Coordinator (Contract-PR).
- `packages/contracts/**` und `apps/api/src/db/schema.ts` sind während paralleler Feature-Worktrees **eingefroren (LOCKED)**.

---

## 5. Security-Basics (Verbindlich für alle Module)

1. **Input-Validierung:** Jede API-Route validiert `params`, `query` und JSON-`body` mit dem passenden Schema aus `@coherence/contracts` und gibt bei Fehlern ein standardisiertes `ApiErrorResponse` zurück.
2. **Invite-Only & Passwort-Sicherheit (Zero SMTP):**
   - Registrierung ist ausschließlich über gültige, nicht abgelaufene, nicht widerrufene Einladungen (`invites`) möglich; Einlösung erfolgt atomar in einer SQLite-Transaktion (`uses_count < max_uses`).
   - Passwörter mindestens 12 Zeichen (kein leeres Passwort erlaubt), gehasht ausschließlich mit `node:crypto` `scrypt` (`N=32768, r=8, p=1`, zufälliger 16-Byte-Salt) und `crypto.timingSafeEqual`.
   - Passwort-Resets erfolgen über vom Admin generierte Einmal-Tokens (`password_reset_tokens`), atomar konsumiert und verknüpft mit automatischer Session-Invalidierung.
3. **Opaque Tokens & Session-Cookies:**
   - Session-Tokens, Invite-Codes und Password-Reset-Tokens haben mindestens 256 Bit Entropie (`crypto.randomBytes(32).toString("base64url")`).
   - In der Datenbank wird **ausschließlich** der SHA-256-Hash des Tokens gespeichert — niemals Klartext.
   - Session-Cookie: `HttpOnly`, `SameSite=Lax`, `Path=/`, und `Secure` in Produktion (`COOKIE_SECURE=true`).
4. **Brute-Force-Schutz (Rate-Limiting):**
   - Verpflichtend auf `/api/auth/login` (IP + normalisierter Username), `/api/auth/register`, `/api/auth/invites/check` und `/api/auth/password-reset/confirm`.
5. **CSRF & HTTP-Security:**
   - Mutierende Endpunkte (`POST`, `PUT`, `PATCH`, `DELETE`) prüfen `Origin` gegen `env.APP_ORIGIN` und erzwingen `application/json` bei Payload-Routen.
   - Security-Header (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) auf allen Antworten.
6. **Datenschutz & Anti-Enumeration:**
   - Login liefert bei falschem User oder Passwort identische generische Fehler (`401 INVALID_CREDENTIALS`).
   - Niemals Passwörter, Session-Tokens, Cookies, Invite-Klartexte oder private Habit-Notizen in Logs ausgeben.
   - Admin-Endpunkte (`/api/admin/*`) zeigen ausschließlich Account- & Invite-Metadaten — **niemals** fremde Habit-Logs, Specs oder Reviews.
7. **SQL-Sicherheit:**
   - Ausschließlich parametrisierte Drizzle-ORM-Queries (`eq`, `and`, `gte`, `lte`, SQL-Templates ohne String-Konkatenation).
   - `PRAGMA foreign_keys = ON` ist auf jeder SQLite-Verbindung aktiv.

---

## 6. Test-Pflichten & Definition of Done

Jedes Feature-Modul muss vor einem Merge in `main` folgende Tests enthalten und bestehen:
1. **Unit-Tests:** Domänen-Validatoren, reine Berechnungsfunktionen (Streaks, Backfill, Orthogonalität, 70-%-Regel), Edge-Cases (Zeitzonenwechsel, Schaltjahre, leere Daten).
2. **API-Integrationstests (`app.request()` gegen In-Memory SQLite `:memory:` mit Drizzle-Migrationen):**
   - Happy-Path für jeden implementierten Endpunkt.
   - **Pflicht-Negativtests für Security & Mandantentrennung:**
     - Unauthentifizierter Request auf geschützte Route → `401 UNAUTHORIZED`.
     - Nicht-Admin auf `/api/admin/*` → `403 FORBIDDEN`.
     - Cross-User-IDOR-Versuch (User A greift auf Ressourcen/Patch-IDs von User B zu) → `404` oder `403`, **null** Datenleck.
     - Abgelaufener/verbrauchter/widerrufener Invite oder falsche `allowedEmail` → abgelehnt.
     - Brute-Force-Rate-Limit → `429 RATE_LIMITED`.
3. **Qualitäts-Gate vor jedem Abschluss:**
   - `npm run verify` (`typecheck` + `lint` + `test` + `build`) muss vollständig mit Exit-Code `0` durchlaufen.
   - `docker compose --env-file .env.example config` muss fehlerfrei validieren.
