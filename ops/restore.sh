#!/bin/sh
# Restores a backup made by backup.sh into an EMPTY database.
#
#   PGHOST=... PGUSER=... PGPASSWORD=... PGDATABASE=nutritrack_restored ./ops/restore.sh /backups/nutritrack-20261205-020000.sql.gz
#
# It refuses to run into a database that already has tables, so it can never
# overwrite live data by accident. Restore into a new database first, check it
# (see docs/DEPLOY.md), and only then point the app at it.
set -eu

FILE="${1:?usage: restore.sh <backup.sql.gz>}"
[ -f "$FILE" ] || { echo "no such file: $FILE" >&2; exit 1; }

EXISTING="$(psql -tAc "select count(*) from information_schema.tables where table_schema = 'public'")"
if [ "$EXISTING" != "0" ]; then
  echo "refusing to restore: database '${PGDATABASE:-?}' already has $EXISTING tables. Create a new empty database." >&2
  exit 1
fi

gzip -dc "$FILE" | psql -v ON_ERROR_STOP=1 -q
echo "restored $FILE"
