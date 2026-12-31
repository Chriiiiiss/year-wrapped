#!/bin/sh
# Run on the deployment host from the checked-out project, not during a game.
set -eu
[ -f .env ] || { echo 'Missing .env' >&2; exit 1; }
docker compose up -d --build --wait
