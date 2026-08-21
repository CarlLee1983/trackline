#!/usr/bin/env sh
# Runs E2E against an isolated, disposable development stack; no OAuth secrets required.
set -eu

e2e_root="$(mktemp -d /private/tmp/trackline-e2e.XXXXXX)"
e2e_project="trackline_e2e_$$"
cleanup() {
  docker compose -p "$e2e_project" down --volumes --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$e2e_root"
}
trap cleanup EXIT INT TERM

export POSTGRES_PASSWORD="e2e-validation-password"
export NODE_ENV="development"
export DEV_AUTH_EMAIL="e2e@example.test"
export AUTH_SECRET="e2e-auth-secret-is-long-enough-to-sign-sessions"
export POSTGRES_DATA_DIR="$e2e_root/postgres"
export API_PORT="3100"
export POSTGRES_PORT="55432"

docker compose -p "$e2e_project" up --build --detach --wait
E2E_BASE_URL="http://localhost:$API_PORT" npx playwright test
