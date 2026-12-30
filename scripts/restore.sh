#!/usr/bin/env bash
# Replace the live 99 Strength database with a backup. Backs up the current data first.
#   scripts/restore.sh            lists the backups
#   scripts/restore.sh <name>     restores one, such as 20261230-040000
# Uses the Docker context "scaleslayer". On the server itself, set STRENGTH_CONTEXT=default.
set -euo pipefail
PROJECT=${STRENGTH_PROJECT:-ninetyninestrength-api-wmxfpu}
d() { MSYS_NO_PATHCONV=1 docker --context "${STRENGTH_CONTEXT:-scaleslayer}" "$@"; }
find_one() { d ps -aq --filter "label=com.docker.compose.project=$PROJECT" --filter "label=com.docker.compose.service=$1" --filter label=com.docker.compose.oneoff=False; }
BACKUP=$(find_one backup)
API=$(find_one api)
[[ $BACKUP =~ ^[0-9a-f]+$ && $API =~ ^[0-9a-f]+$ ]] || { echo "Expected one backup and one api container."; exit 1; }

if [ $# -eq 0 ]; then d exec "$BACKUP" ls -lh /backups; exit; fi
[[ $1 =~ ^[0-9]{8}-[0-9]{6}$ ]] || { echo "Give a backup name such as 20261230-040000."; exit 1; }
d exec "$BACKUP" pg_restore -f /dev/null "/backups/$1.dump" || { echo "Backup $1 is missing or damaged."; exit 1; }
d stop "$API" >/dev/null
trap 'd start "$API" >/dev/null' EXIT
NOW=$(date -u +%Y%m%d-%H%M%S)
d exec "$BACKUP" pg_dump -Fc -f "/backups/$NOW.dump"
echo "Saved the current data as $NOW."
# One transaction: if anything fails, the live data stays as it was. The schema is dropped whole so that tables
# newer than the backup go too, and the api then reapplies their migrations when it starts.
d exec "$BACKUP" sh -c "pg_restore -f /tmp/restore.sql /backups/$1.dump &&
  psql -q -o /dev/null -v ON_ERROR_STOP=1 --single-transaction -c 'DROP SCHEMA public CASCADE' -c 'CREATE SCHEMA public' -f /tmp/restore.sql"
echo "Restored $1."
