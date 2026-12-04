## Context

The directory already returns public player IDs. NestJS requires a registered player using the identity verified by Cloudflare Access. Relationships need consent from the other member and must survive repeated requests and concurrent clicks.

## Goals / Non-Goals

Provide a private two-party request, pending, and accepted flow. The backlog only describes requesting and accepting a friendship.

## Decisions

- Store one row per unordered pair, with sorted IDs as the primary key, the requester's ID, and a nullable acceptance timestamp. Constrain both members to registered players. Use an additive migration in deploy/migrations. The NestJS database provider compiles parameterized operations for the existing private D1 binding.
- GET /api/me/friendships returns a relationships array of playerId and caller-relative status. POST /api/me/friendships/:playerId/request creates or reads the existing relationship. POST /api/me/friendships/:playerId/accept transitions a pending request addressed to the caller. Both writes return the caller-relative relationship.
- The possible statuses are incoming, outgoing, and friends. A crossed or retried request reads the existing state without accepting it. The recipient can safely retry acceptance. The sender cannot accept a request, and unrelated callers cannot read or act on it.
- Web and Android phone combine relationship state with existing directory data. On failure, clients surface existing request feedback and let the player retry or refresh. There is no watch-to-phone change.

## Risks / Trade-offs

Friendship management requires the D1 migration before releasing the API. Apply it only to isolated local D1 during this work.
