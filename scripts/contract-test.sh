#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?}" "${CORS_ORIGIN:?}"
port="${PORT:-3000}"
url="http://localhost:$port"
log="${RUNNER_TEMP:-/tmp}/contract-server.log"
jar="$(mktemp)"

(cd packages/db && bunx prisma db push && bun prisma/seed.ts)

PORT="$port" bun apps/server/src/index.ts >"$log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -f "$jar"' EXIT

for _ in $(seq 1 60); do
  curl -sf "$url/" >/dev/null && break
  sleep 0.5
done
curl -sf "$url/" >/dev/null || { cat "$log"; exit 1; }

curl -sf -c "$jar" -o /dev/null \
  -H "Content-Type: application/json" -H "Origin: $CORS_ORIGIN" \
  -d '{"name":"Contract Bot","email":"contract-bot@example.com","password":"contract-bot-password"}' \
  "$url/api/auth/sign-up/email"
token="$(awk '$6 == "better-auth.session_token" { print $7 }' "$jar")"
(cd packages/db && bun -e 'import prisma from "./src/index";
await prisma.user.update({ where: { email: "contract-bot@example.com" }, data: { role: "admin" } });
process.exit(0);')

schemathesis() {
  uvx schemathesis@4.34.4 run contrat/openapi.yaml \
    --url "$url" \
    -H "Cookie: better-auth.session_token=$token" \
    -H "Origin: $CORS_ORIGIN" \
    --checks not_a_server_error,response_schema_conformance \
    --generation-deterministic \
    --max-examples 30 \
    "$@" || { echo "--- server log"; tail -100 "$log"; exit 1; }
}

# sign-out revokes the shared session, so it runs last on its own; /geocode, the card setup and paid orders call external APIs
schemathesis --exclude-path /api/auth/sign-out --exclude-path /geocode --exclude-path /me/payment-methods/setup \
  --exclude-path '/events/{id}/orders'
schemathesis --include-path /api/auth/sign-out
