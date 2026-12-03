# Design

## Context

The public Worker entry point currently checks a single Cloudflare Access email and forwards requests to a NestJS container. D1 is bound in the Worker. The web and Android clients have no player identity or game persistence today.

## Goals / Non-Goals

Use one identity and data model across mobile web and native Android. Keep the Worker as the public entry point and the watch-to-phone contracts outside this change.

## Decisions

### Private identity and native sign-in

Keep an exact email allowlist for the trial and normalize the verified email consistently. Use one internal player ID per approved identity. The web app, including on iPhone, uses its same-origin authenticated browser session after Cloudflare Access verifies an emailed one-time PIN. For Android, first prove a system-browser sign-in flow against the deployed Access gate, with a short-lived, single-use, app-bound code exchange and revocable app credentials stored in Android Keystore-backed storage. The Worker must authenticate native API requests before forwarding them. If the current Access configuration cannot support the verified browser-to-app flow and native API access, resolve the API ingress and identity-provider configuration before building the Android screens. Preserve private access for both paths. The verified, normalized email is the sign-in identity and is stored privately on the player profile. The trial requires no phone number collection or SMS.

The Worker replaces any client-provided internal identity header with verified identity before forwarding. NestJS trusts that context only on private Worker ingress. Local development uses a clearly isolated test identity fixture. Cookie-authenticated writes require same-origin request protection.

### Shared API and persistence

NestJS owns registration and game authorization. Both clients use the same JSON API.

| Endpoint | Request body | Success response |
|---|---|---|
| `GET /api/me` | None | `200` with `{"player": null, "email": "alex@example.com"}` before registration or `{"player": {"id": "3d13eb5e-2d38-4e51-86cd-47d1e4777a13", "displayName": "Alex", "email": "alex@example.com"}}` afterward |
| `POST /api/players` | `{"displayName": "Alex", "email": "alex@example.com"}` | `201` with the same private player shape wrapped in `player`. Repeat registration returns the existing profile with `200`. |
| `GET /api/players` | None | `200` with `{"players": [{"id": "3d13eb5e-2d38-4e51-86cd-47d1e4777a13", "displayName": "Alex"}]}` |
| `POST /api/games` | `{"opponentPlayerId": "b685eafd-4fc7-445a-9231-eb70581f695d"}` | `201` with the open game |
| `GET /api/games` | None | `200` with `{"games": [...]}` in newest-first order |
| `GET /api/games/:id` | None | `200` with the game |
| `POST /api/games/:id/close` | `{"creatorScore": 11, "opponentScore": 8}` | `200` with the closed game, including on an identical retry |

A closed game response contains:

```json
{
  "id": "g1",
  "status": "closed",
  "creator": { "id": "3d13eb5e-2d38-4e51-86cd-47d1e4777a13", "displayName": "Alex" },
  "opponent": { "id": "b685eafd-4fc7-445a-9231-eb70581f695d", "displayName": "Sam" },
  "startedAt": "2026-12-03T17:00:00Z",
  "closedAt": "2026-12-03T17:18:00Z",
  "finalScore": { "creator": 11, "opponent": 8 }
}
```

Open games have null values for `closedAt` and `finalScore`. Use `400` for invalid input, `401` for missing or expired app credentials, `403` for insufficient permission or missing registration, `404` for an unknown game or opponent, and `409` for closure with scores that differ from the saved result. Return JSON errors with a stable `code` and a human-readable `message`. The Worker derives the caller identity from verified credentials.

### Core entities

- **Player** has a server-generated unique UUID v4, display name, private verified email unique after normalization, and registration time. Registration requires the submitted email to match the verified identity after normalization. A mismatch returns `403` with `EMAIL_MISMATCH`. Persist the verified value. Before registration, `GET /api/me` also returns the caller’s verified email in a top-level `email` field so the client can prefill the form. Only the player's own profile response includes that email.
- **Game** has an ID, creator and opponent player IDs, start time, nullable closing time, and two nullable final scores. The creator and opponent are distinct registered players. A session will group games in a future change.
- **Android credential** stores a token hash, authenticated identity, expiry, and revocation state. It can exist before player registration.


Keep Kysely-compiled queries and D1 execution in the Worker deployment workspace. Add a private binding-backed bridge for the container to request named persistence operations from the Worker. Verify the bridge locally and in staging early. Expose no client-callable database transport. Use D1 uniqueness for registration and foreign keys for participant references. Keep both final scores and the closing timestamp on the game row and write them together with a conditional update that requires ownership and an open game.

### Client behavior

Use the existing React Router and TanStack Query setup in `apps/web` and Compose in `apps/android/mobile`. On iPhone, use responsive layouts with touch-friendly controls and keep both score fields usable when the on-screen keyboard is open. Each client loads the current player before opening the directory and games. Refresh lists when revisited and after successful writes. Retain form input on recoverable errors, suppress repeated submissions while a request is pending, and refresh a game when a close response is lost or conflicts.

## Risks / Trade-offs

- Android sign-in and the container-to-Worker persistence bridge are the main integration risks. Prove both before building shared flows around them.
- A two-account trial cannot prove that a registered bystander can see a game. Cover that rule with a third synthetic identity in integration tests.
- Closed scores are final for this release. Show participant names and both scores together before submission.

## Migration Plan

Apply additive, versioned D1 migrations from the deployment workspace in local integration tests and staging before enabling the release. Provision both approved emails through private deployment configuration and verify existing owner access. If rollback is needed, disable the new routes and clients or redeploy the previous app and Worker while retaining D1 records.
