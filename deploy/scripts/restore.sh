#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Usage: $0 <backup-file.db.gz> [target-db-path]" >&2
  exit 1
fi

BACKUP_ARCHIVE="$1"
TARGET_DB="${2:-${DATABASE_PATH:-/data/coherence.db}}"

if [[ ! -f "${BACKUP_ARCHIVE}" ]]; then
  echo "[restore] Backup file not found: ${BACKUP_ARCHIVE}" >&2
  exit 1
fi

TARGET_DIR="$(dirname "${TARGET_DB}")"
mkdir -p "${TARGET_DIR}"

TMP_RESTORE="$(mktemp "${TARGET_DIR}/.restore-XXXXXX")"
trap 'rm -f "${TMP_RESTORE}"' EXIT

gzip -dc "${BACKUP_ARCHIVE}" > "${TMP_RESTORE}"

INTEGRITY="$(sqlite3 "${TMP_RESTORE}" "PRAGMA integrity_check;")"
if [[ "${INTEGRITY}" != "ok" ]]; then
  echo "[restore] Integrity check failed: ${INTEGRITY}" >&2
  exit 1
fi

OWNER_SPEC=""
if [[ -f "${TARGET_DB}" ]]; then
  OWNER_SPEC="$(stat -c '%u:%g' "${TARGET_DB}" 2>/dev/null || true)"
elif [[ -d "${TARGET_DIR}" ]]; then
  OWNER_SPEC="$(stat -c '%u:%g' "${TARGET_DIR}" 2>/dev/null || true)"
fi
if [[ -n "${OWNER_SPEC}" ]]; then
  chown "${OWNER_SPEC}" "${TMP_RESTORE}" 2>/dev/null || true
fi

rm -f "${TARGET_DB}-wal" "${TARGET_DB}-shm"
mv -f "${TMP_RESTORE}" "${TARGET_DB}"
trap - EXIT

echo "[restore] Restored verified SQLite database to: ${TARGET_DB}"
