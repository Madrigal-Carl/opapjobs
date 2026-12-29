#!/usr/bin/env bash
# Backs up the database and every uploaded file, then removes backups older than KEEP_DAYS.
# The database password comes from ~/.pgpass, so it never shows in the process list.
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:?set APP_DIR}"
BACKUP_DIR="${BACKUP_DIR:?set BACKUP_DIR}"
KEEP_DAYS="${KEEP_DAYS:-14}"

env_value() {
    grep -E "^$1=" "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d "\"'\r"
}

mkdir -p "$BACKUP_DIR"
# UTC, because System health reads the time from this name.
stamp="$(date -u +%Y-%m-%d_%H%M%S)"
work="$BACKUP_DIR/.$stamp.partial"
mkdir "$work"
trap 'rm -rf "$work"' EXIT

pg_dump --format=custom --no-owner --file="$work/database.dump" \
    --host="$(env_value DB_HOST)" --port="$(env_value DB_PORT)" \
    --username="$(env_value DB_USERNAME)" "$(env_value DB_DATABASE)"
# Fails here, before anything old is removed, if the dump can't be read back.
pg_restore --list "$work/database.dump" > /dev/null

tar -czf "$work/files.tar.gz" -C "$APP_DIR/storage" app

mv "$work" "$BACKUP_DIR/$stamp"
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??_??????' -mtime "+$KEEP_DAYS" -exec rm -rf {} +
echo "$(date -Is) backup saved: $BACKUP_DIR/$stamp"
