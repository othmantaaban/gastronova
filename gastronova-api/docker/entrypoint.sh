#!/bin/sh
set -eu

MEDUSA=./node_modules/.bin/medusa

echo "[entrypoint] running database migrations..."
$MEDUSA db:migrate

if [ "${SEED_ON_START:-false}" = "true" ]; then
  echo "[entrypoint] seeding sample data (idempotent)..."
  $MEDUSA exec ./src/scripts/seed.js
fi

echo "[entrypoint] starting GastroNova API on port ${PORT:-9000}"
exec $MEDUSA start
