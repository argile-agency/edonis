#!/usr/bin/env bash
# Regenerates docs/screenshots/ from a fresh demo database on a private port (never touches the dev server).
set -euo pipefail
cd "$(dirname "$0")/.."
PORT=${SCREENSHOTS_PORT:-3390}
export NODE_ENV=test PORT DB_CONNECTION=sqlite DB_FILENAME=./tmp/screenshots.sqlite3 CONTENT_STORAGE_PATH=./tmp/storage-screenshots
if lsof -tiTCP:"$PORT" -sTCP:LISTEN >/dev/null; then echo "port $PORT busy (set SCREENSHOTS_PORT)"; exit 1; fi
rm -rf "$DB_FILENAME" "$CONTENT_STORAGE_PATH"
node ace migration:run --force >/dev/null && node ace db:seed >/dev/null
node ace serve > tmp/screenshots-serve.log 2>&1 &
cleanup() { for L in $(lsof -tiTCP:"$PORT" -sTCP:LISTEN); do kill "$L" $(ps -o ppid= -p "$L") 2>/dev/null || true; done; rm -rf "$DB_FILENAME" "$CONTENT_STORAGE_PATH"; }
trap cleanup EXIT INT TERM
i=0; until curl -sf -o /dev/null "http://localhost:$PORT/login"; do i=$((i+1)); [ $i -lt 120 ] || { echo "server did not start, see tmp/screenshots-serve.log"; exit 1; }; sleep 1; done
node scripts/screenshots.mjs "http://localhost:$PORT"
echo "docs/screenshots updated"
