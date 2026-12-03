# Ping Pong architecture

The mobile web and Android apps call one NestJS HTTP API. The Cloudflare Worker
enforces Cloudflare Access, then forwards the verified email to the private
NestJS container. NestJS owns player registration, game authorization, and
persistence.

## Decision: NestJS calls D1 directly

NestJS owns the database schema types and Kysely queries. It compiles
parameterized SQLite statements and sends them over HTTPS to the Cloudflare
D1 REST query endpoint. The database enforces player uniqueness, participant
references, and atomic game closure. The Worker has no database gateway or
game queries. Wrangler uses the `DB` target to apply versioned migrations from
`deploy/migrations`.

The previous design kept the database credential out of the container by
routing each operation through a private Worker gateway. Direct REST keeps
application persistence together in the backend and removes the gateway and
its operation protocol. It requires container internet egress and a Cloudflare
API credential.

The container receives the target account ID, database ID, and
`D1_API_TOKEN` at startup. Keep the token in Cloudflare Worker secrets and
scope it to **D1 Write** for the target account. That permission is
account-scoped. The database ID selects the target database in code and does
not narrow what the token can access. Keep the token out of public requests,
logs, source control, and image layers.

Validate each environment by applying the migrations and checking
`GET /api/db/health` through the signed-in application. Local integration tests
exercise backend-compiled statements against isolated D1 and simulate REST
responses, including concurrent closure and upstream errors.
