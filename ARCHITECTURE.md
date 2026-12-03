# Ping Pong architecture

The mobile web and Android apps call one NestJS HTTP API. The public Cloudflare
Worker enforces Cloudflare Access and forwards the verified email to the
private NestJS container. NestJS owns player registration, game authorization,
and persistence.

## Decision: Execute NestJS queries through a private D1 binding

NestJS owns the database schema types and Kysely queries. It compiles
parameterized SQLite statements and sends them to
`POST http://ping-pong-db.internal/query`. The private HTTP transport is
implemented through a Cloudflare container outbound intercept. The named
Worker entrypoint prepares and binds the statement on `DB` and returns rows.
Wrangler uses that same binding as the target for migrations in
`deploy/migrations`.

The public Worker has no route to the query entrypoint. The container runs with
internet egress disabled. It has no database API token. NestJS is trusted
with SQL access to the bound database and constructs all SQL itself.
Client-supplied values go through parameter binding, and authorization stays
in NestJS. The gateway handles transport and exposes generic errors.

Direct D1 REST was considered. It would remove the private transport but
require internet egress and an account-scoped D1 credential in the container.
The binding limits the transport to the configured database and avoids
issuing or rotating that credential.

Validate each environment by applying the migrations and checking
`GET /api/db/health` through the signed-in application. Local integration tests
exercise backend-compiled statements against isolated D1, including concurrent
closure and rejected gateway requests.
