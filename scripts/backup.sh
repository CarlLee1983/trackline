#!/usr/bin/env sh
set -eu
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_DIR:?BACKUP_DIR is required}"
mkdir -p "$BACKUP_DIR"
pg_dump --format=custom --file="$BACKUP_DIR/trackline-$(date +%F).dump" "$DATABASE_URL"
find "$BACKUP_DIR" -name 'trackline-*.dump' -mtime +30 -delete
