#!/bin/sh
# Démarrage de PocketBase dans l'image Docker.
# - Applique les migrations du dépôt (schéma, index, règles d'accès).
# - Si PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD sont fournis (variables d'environnement Dokploy, jamais
#   dans le dépôt), crée ou met à jour le compte d'administration.
set -eu

OPTS="--dir /pb/pb_data --migrationsDir /pb/pb_migrations --hooksDir /pb/pb_hooks"

pocketbase migrate up $OPTS

if [ -n "${PB_ADMIN_EMAIL:-}" ] && [ -n "${PB_ADMIN_PASSWORD:-}" ]; then
  pocketbase superuser upsert "$PB_ADMIN_EMAIL" "$PB_ADMIN_PASSWORD" $OPTS >/dev/null
  echo "Compte d'administration prêt : $PB_ADMIN_EMAIL"
fi

exec pocketbase serve --http 0.0.0.0:8090 --publicDir /pb/pb_public --hooksWatch=false $OPTS "$@"
