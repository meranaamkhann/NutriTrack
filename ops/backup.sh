#!/bin/sh
# Dumps the database to a compressed, timestamped file and removes old ones.
#
# Used two ways:
#   - by the `backup` service in docker-compose.prod.yml (runs once a day)
#   - by hand:  PGHOST=... PGUSER=... PGPASSWORD=... PGDATABASE=... ./ops/backup.sh /some/dir
#
# A backup that stays on the same disk as the database is not a backup if that
# disk fails: copy the folder somewhere else too (see docs/DEPLOY.md).
set -eu

DIR="${1:-${BACKUP_DIR:-/backups}}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$DIR/nutritrack-$STAMP.sql.gz"
TMP="$FILE.partial"

mkdir -p "$DIR"

# Write to a temp name first so a crash can never leave a half-written file
# that looks like a good backup.
pg_dump --no-owner --no-privileges | gzip -9 > "$TMP"

# A dump of a live database is never empty; refuse to keep one that is.
if [ "$(gzip -dc "$TMP" | wc -c)" -lt 1000 ]; then
  rm -f "$TMP"
  echo "backup failed: the dump was empty" >&2
  exit 1
fi

mv "$TMP" "$FILE"
echo "backup written: $FILE ($(du -h "$FILE" | cut -f1))"

find "$DIR" -name 'nutritrack-*.sql.gz' -mtime +"$KEEP_DAYS" -print -delete | sed 's/^/removed old backup: /'
