#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${DATABASE_PATH:-/data/coherence.db}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAILY="${BACKUP_RETENTION_DAILY:-14}"
RETENTION_WEEKLY="${BACKUP_RETENTION_WEEKLY:-8}"

if [[ ! -f "${DB_PATH}" ]]; then
  echo "[backup] Database not found at '${DB_PATH}', skipping."
  exit 0
fi

mkdir -p "${BACKUP_DIR}/daily" "${BACKUP_DIR}/weekly"

TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP_DB="$(mktemp /tmp/coherence-backup-XXXXXX.db)"
trap 'rm -f "${TMP_DB}"' EXIT

sqlite3 "${DB_PATH}" ".timeout 5000" ".backup '${TMP_DB}'"

INTEGRITY="$(sqlite3 "${TMP_DB}" "PRAGMA integrity_check;")"
if [[ "${INTEGRITY}" != "ok" ]]; then
  echo "[backup] Integrity check failed: ${INTEGRITY}" >&2
  exit 1
fi

DAILY_FILE="${BACKUP_DIR}/daily/coherence-${TIMESTAMP}.db.gz"
gzip -c "${TMP_DB}" > "${DAILY_FILE}"

# Copy Sunday backups into weekly retention folder
if [[ "$(date -u +%u)" -eq 7 ]]; then
  WEEK_TAG="$(date -u +%G-W%V)"
  cp "${DAILY_FILE}" "${BACKUP_DIR}/weekly/coherence-${WEEK_TAG}.db.gz"
fi

# Prune old daily backups (keep newest RETENTION_DAILY)
mapfile -t DAILY_FILES < <(ls -1t "${BACKUP_DIR}/daily"/coherence-*.db.gz 2>/dev/null || true)
if (( ${#DAILY_FILES[@]} > RETENTION_DAILY )); then
  for old_file in "${DAILY_FILES[@]:RETENTION_DAILY}"; do
    rm -f "${old_file}"
  done
fi

# Prune old weekly backups (keep newest RETENTION_WEEKLY)
mapfile -t WEEKLY_FILES < <(ls -1t "${BACKUP_DIR}/weekly"/coherence-*.db.gz 2>/dev/null || true)
if (( ${#WEEKLY_FILES[@]} > RETENTION_WEEKLY )); then
  for old_file in "${WEEKLY_FILES[@]:RETENTION_WEEKLY}"; do
    rm -f "${old_file}"
  done
fi

echo "[backup] Created verified snapshot: ${DAILY_FILE}"
