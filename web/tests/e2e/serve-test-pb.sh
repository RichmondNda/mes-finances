#!/usr/bin/env bash
# Serveur des tests de bout en bout : PocketBase sur une base neuve (migrations et hooks du dépôt),
# qui sert le build statique de l'interface comme en production (pb_public).
set -euo pipefail
cd "$(dirname "$0")/../.."

DATA=.pb-test
PB=../pocketbase/pocketbase
OPTS=(--dir "$DATA" --migrationsDir ../pocketbase/pb_migrations --hooksDir ../pocketbase/pb_hooks)

rm -rf "$DATA"
"$PB" migrate up "${OPTS[@]}" >/dev/null
"$PB" superuser upsert "${E2E_ADMIN_EMAIL:-admin@test.local}" "${E2E_ADMIN_PASSWORD:-admin-test-1234}" "${OPTS[@]}" >/dev/null
exec "$PB" serve --http 127.0.0.1:3123 --publicDir .output/public --hooksWatch=false "${OPTS[@]}"
