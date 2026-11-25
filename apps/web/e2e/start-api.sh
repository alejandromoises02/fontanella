#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../.."

E2E_DATABASE=fontanella_e2e
DB_USER=$(docker compose exec -T db printenv POSTGRES_USER)
DB_PASSWORD=$(docker compose exec -T db printenv POSTGRES_PASSWORD)
DB_PORT=$(docker compose port db 5432 | awk -F: '{print $NF}')

docker compose exec -T db psql -q -U "$DB_USER" -d postgres \
  -c "DROP DATABASE IF EXISTS $E2E_DATABASE WITH (FORCE);" \
  -c "CREATE DATABASE $E2E_DATABASE;"

export DATABASE_URL="postgres://$DB_USER:$DB_PASSWORD@127.0.0.1:$DB_PORT/$E2E_DATABASE"
export PORT=3100
export AUTH_MODE=demo
export JWT_SECRET=e2e-only-secret-not-used-anywhere-else
export RATE_LIMIT_MAX=1000
export LOG_LEVEL=warn

pnpm --filter @fontanella/api db:migrate
pnpm --filter @fontanella/api db:seed
exec pnpm --filter @fontanella/api exec tsx src/server.ts
