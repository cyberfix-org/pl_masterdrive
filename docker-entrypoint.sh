#!/bin/sh
set -e

echo "→ MasterDrive: inicjalizacja bazy danych..."
node /app/scripts/init-db.mjs

echo "→ MasterDrive: start serwera na ${HOST:-0.0.0.0}:${PORT:-4321}"
exec "$@"
