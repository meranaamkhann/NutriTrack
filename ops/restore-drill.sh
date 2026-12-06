#!/bin/sh
# Proves a backup can actually be restored, without touching live data.
#
# Restores the newest backup (or the file you name) into a temporary database,
# compares it with the live one, then deletes the temporary database.
#
#   docker compose -f docker-compose.prod.yml exec backup /ops/restore-drill.sh
#
# Uses the usual PGHOST / PGUSER / PGPASSWORD; PGDATABASE is the LIVE database.
set -eu

DIR="${BACKUP_DIR:-/backups}"
LIVE="${PGDATABASE:-nutritrack}"
DRILL="restore_drill_$$"
HERE="$(cd "$(dirname "$0")" && pwd)"
FILE="${1:-$(ls -t "$DIR"/nutritrack-*.sql.gz 2>/dev/null | head -1)}"

[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "no backup found in $DIR" >&2; exit 1; }
echo "using $FILE"

psql -d postgres -qc "CREATE DATABASE $DRILL"
trap 'psql -d postgres -qc "DROP DATABASE IF EXISTS $DRILL" >/dev/null 2>&1' EXIT

PGDATABASE="$DRILL" sh "$HERE/restore.sh" "$FILE" >/dev/null

echo "table            restored   live now"
for t in users profiles foods food_logs recipes weights water_logs; do
  l="$(PGDATABASE="$LIVE" psql -tAc "select count(*) from $t")"
  # A backup made before an upgrade won't have tables added since; say so instead of failing.
  if [ "$(PGDATABASE="$DRILL" psql -tAc "select to_regclass('public.$t') is not null")" = "t" ]; then
    r="$(PGDATABASE="$DRILL" psql -tAc "select count(*) from $t")"
  else
    r="(older)"
  fi
  printf '%-16s %8s %10s\n' "$t" "$r" "$l"
done
echo "OK: the backup restored cleanly. Live counts can be higher than restored ones, because people keep using the app after the backup was taken."
