# Design

## Context

The Worker uses the Cloudflare Access policy as the trial allowlist. It requires a verified email from the Access context before forwarding requests to the private NestJS container. NestJS reaches D1 through a private container outbound intercept. The web and Android clients have no player identity or game persistence today.

## Goals / Non-Goals

Use one identity and data model across mobile web and native Android. Keep the Worker as the public entry point and the watch-to-phone contracts outside this change.

## Decisions

### Private identity and native sign-in

Configure one self-hosted Cloudflare Access application for the web app and API, with an exact trial email allowlist and emailed one-time PIN sign-in. Safari uses the Access cookie for same-origin requests. Android uses Cloudflare Access Managed OAuth with the authorization code flow, S256 PKCE, and the RFC 8707 resource indicator. Open sign-in in the system browser and return through a registered Android redirect URI. Store the Cloudflare-issued bearer credential in Android Keystore-backed storage and reauthorize when it expires. Cloudflare validates the bearer token. The Worker consumes the verified Access identity and uses the same normalized email for both clients.

Prove this on staging before implementing Android sign-in. Verify that the Access application can enable Managed OAuth, that the Android client can discover the endpoints and complete the redirect, and that authenticated bearer requests resolve to the same verified email as Safari at the Worker. Keep the staging hostname behind Access throughout the check. The verified email is stored privately on the player profile.

The Worker replaces any client-provided internal identity header with verified identity before forwarding. NestJS trusts that context only on private Worker ingress. Local development uses a clearly isolated test identity fixture. Cookie-authenticated writes require same-origin request protection.

### Shared API and persistence

NestJS owns registration and game authorization. Both clients use the same JSON API.

| Endpoint                    | Request body                                                   | Success response                                                                                                                                                                                             |
| --------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/me`               | None                                                           | `200` with `{"player": null, "email": "alex@example.com"}` before registration or `{"player": {"id": "3d13eb5e-2d38-4e51-86cd-47d1e4777a13", "displayName": "Alex", "email": "alex@example.com"}}` afterward |
| `POST /api/players`         | `{"displayName": "Alex", "email": "alex@example.com"}`         | `201` with the same private player shape wrapped in `player`. Repeat registration returns the existing profile with `200`.                                                                                   |
| `GET /api/players`          | None                                                           | `200` with `{"players": [{"id": "3d13eb5e-2d38-4e51-86cd-47d1e4777a13", "displayName": "Alex"}]}`                                                                                                            |
| `POST /api/games`           | `{"opponentPlayerId": "b685eafd-4fc7-445a-9231-eb70581f695d"}` | `201` with the open game                                                                                                                                                                                     |
| `GET /api/games`            | None                                                           | `200` with `{"games": [...]}` in newest-first order                                                                                                                                                          |
| `GET /api/games/:id`        | None                                                           | `200` with the game                                                                                                                                                                                          |
| `POST /api/games/:id/close` | `{"creatorScore": 11, "opponentScore": 8}`                     | `200` with the closed game, including on an identical retry                                                                                                                                                  |

A closed game response contains:

```json
{
  "id": "g1",
  "status": "closed",
  "creator": {
    "id": "3d13eb5e-2d38-4e51-86cd-47d1e4777a13",
    "displayName": "Alex"
  },
  "opponent": {
    "id": "b685eafd-4fc7-445a-9231-eb70581f695d",
    "displayName": "Sam"
  },
  "startedAt": "2026-12-03T17:00:00Z",
  "closedAt": "2026-12-03T17:18:00Z",
  "finalScore": { "creator": 11, "opponent": 8 }
}
```

Open games have null values for `closedAt` and `finalScore`. Use `400` for invalid input, `401` for missing or expired app credentials, `403` for insufficient permission or missing registration, `404` for an unknown game or opponent, and `409` for closure with scores that differ from the saved result. Return JSON errors with a stable `code` and a human-readable `message`. The Worker derives the caller identity from verified credentials.

### Core entities

- **Player** has a server-generated unique UUID v4, display name, private verified email unique after normalization, and registration time. Registration requires the submitted email to match the verified identity after normalization. A mismatch returns `403` with `EMAIL_MISMATCH`. Persist the verified value. Before registration, `GET /api/me` also returns the caller’s verified email in a top-level `email` field so the client can prefill the form. Only the player's own profile response includes that email.
- **Game** has an ID, creator and opponent player IDs, start time, nullable closing time, and two nullable final scores. The creator and opponent are distinct registered players. A session will group games in a future change.


NestJS owns Kysely queries and sends each parameterized SQL statement to `POST http://ping-pong-db.internal/query`. Cloudflare intercepts requests to that hostname and invokes a named Worker entrypoint that executes the statement through its D1 binding and returns rows. The public Worker router has no route to this entrypoint. The container runs with internet egress disabled and needs no D1 API token. See [Architecture](../../../ARCHITECTURE.md) for the trust boundary and deployment checks.

Use D1 uniqueness for registration and foreign keys for participant references. Keep both final scores and the closing timestamp on the game row and write them together with a single conditional update that requires ownership and an open game.

### Client behavior

Use the existing React Router and TanStack Query setup in `apps/web` and Compose in `apps/android/mobile`. On iPhone, use responsive layouts with touch-friendly controls and keep both score fields usable when the on-screen keyboard is open. Each client loads the current player before opening the directory and games. Refresh lists when revisited and after successful writes. Retain form input on recoverable errors, suppress repeated submissions while a request is pending, and refresh a game when a close response is lost or conflicts.

## Risks / Trade-offs

- Validate the private D1 connection on staging. The database health endpoint reports availability without returning SQL or database errors.
- A two-account trial cannot prove that a registered bystander can see a game. Cover that rule with a third synthetic identity in integration tests.
- Closed scores are final for this release. Show participant names and both scores together before submission.

## Migration Plan

Apply additive, versioned D1 migrations from the deployment workspace in local integration tests and staging before enabling the release. Provision both approved emails through private deployment configuration and verify existing owner access. If rollback is needed, disable the new routes and clients or redeploy the previous app and Worker while retaining D1 records.
