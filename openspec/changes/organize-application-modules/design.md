# Design

## Context

See [proposal.md](proposal.md) for the motivation. The earlier refactor isolated competition writes and client reconciliation. This round builds on those seams. NestJS owns authorization and persisted results. The Worker forwards verified identity, serves the private D1 and R2 gateways, and relays competition revision hints. Web and phone converge on the saved detail returned by the API.

## Goals and scope

- Make it possible to find an endpoint, its workflow, and its storage operation within one feature. Give each controller, service, DAO, and client a dedicated file.
- Give UI presentation, client data, and session lifecycle clear owners. Keep related private helpers local to their callers.
- Use the current HTTP routes and DTOs, storage schema, Cloudflare bindings, generated theme tokens, navigation, and watch behavior as the compatibility baseline. New runtime dependencies, Android Gradle modules, and offline persistence are outside this round.

## Decisions

### Backend feature modules

Use NestJS modules for competitions, players, friendships, and health. Keep the root module as the composition point. Use directories for responsibilities that benefit from grouping, such as `http/` and `persistence/`. A small feature can keep its module and service files at the feature root.

```text
apps/backend/src/
  app.module.ts
  competitions/
    competitions.module.ts
    http/
      competitions.controller.ts
      competition.dto.ts
    competitions.service.ts
    persistence/
      competitions.dao.ts
  players/
  friendships/
  health/
  infrastructure/
    database/
    avatars/
```

Controllers own route declarations, DTO validation, verified identity extraction, and HTTP response translation. Resolve registered actors through the players module at the same point in the request as today. Services own use cases, authorization decisions, and mapping saved data into results. Move friendship SQL and workflow out of its controller. Keep avatar upload, replacement, cleanup, and delivery in the players feature with a dedicated avatar service and a private gateway client. Export only the providers other features need. Keep Kysely schema and D1 execution in the shared database infrastructure and feature SQL in DAOs. A feature layout keeps all parts of a change discoverable together, while a global controller or service directory would make contributors cross the repository for one feature.

Expose persistence by operation. For example, the competition DAO owns the batches for detail reads, recording a point, and closing a competition. Keep dependent statements adjacent, including SQLite `changes()` consumers, and keep authorization and concurrency predicates that protect writes in SQL. Preserve current service-level error classification and precedence, including organizer versus game creator checks. Emit the existing revision headers only for the same committed mutations as today. Avatar replacement must continue to preserve the previous image when saving a replacement fails.

The database client still sends compiled, parameterized Kysely statements through the private container intercept to the Worker-bound D1. The avatar client still reaches R2 through its private gateway. Cloudflare Access and NestJS keep their current enforcement roles. The change needs no D1 migration.

### Android phone packages and state

Use packages within `mobile`: `app/` for composition and navigation, `ui/session/`, `ui/players/`, `ui/competitions/`, and `ui/theme/` for screens and state holders, and `data/session/`, `data/players/`, `data/competitions/`, and `data/network/` for repositories, clients, and HTTP transport. Keep the existing Activity entry point wired to the shell. Keep OAuth, player, competition, and event-stream transport in dedicated files with one shared HTTP implementation where applicable. Keep `CredentialStore` in session data. Repositories expose suspend operations and streams to state holders and encapsulate remote access and data mapping. The application uses the server and credential store for data, so a phone DAO would have no local database to own.

Replace `PingPongModel` with focused state holders. The session state holder owns credential lifecycle, sign-in callback and expiry handling, and account state. The directory state holder owns player and friendship view state and avatar interactions. Coordinate profile changes with the session owner so the signed-in profile has one source of truth. The competition state holder owns the list, selected competition and game, saved revision, and pending point action IDs. Scope it across detail and scoreboard so navigation between them preserves the active game and retry state. Compose screens render state and dispatch actions. Navigation and lifecycle signals enter through the app shell.

Keep one competition reconciliation path for successful writes, revision hints, reconnects, and foreground polling. Tie read and subscription work to the current session and competition. Cancel obsolete work and ignore late completions after target or session changes. Preserve the last confirmed snapshot, pending action identity, and existing sign-in expiry and failure handling. The watch retains its existing shell and has no new integration point.

### Web Feature-Sliced Design

Keep app wiring in `app/`, routes in `pages/`, reusable resources in `entities/`, and generic transport and UI primitives in `shared/`. Give each endpoint client its own file under the owning slice's `api/` and put query options and keys in a separate file beside it. Keep cross-route resource reconciliation in the competition entity `model/`. Place the live hook that combines competition state with account handling in `pages/competitions/model/`, where it can import both entities. Keep route views and private form components in `pages/competitions/ui/` and use slice entry points for imports from other layers. This gives the current React and TanStack Query code clear responsibilities without introducing a second cache.

Keep the current routes, query keys, viewer scoping, cancellation, and mutation invalidation behavior. SSE remains a refresh hint and the authenticated HTTP snapshot determines the displayed revision. Detail and scoreboard use the same reconciliation logic. Keep the development-only prototype behind its existing development entry point.

### Development guidelines for agents and contributors

Use the writing-for-agents skill when authoring repository guidance. Keep the root `AGENTS.md` as the entry point for shared commands, OpenSpec, and workspace routing. Add `apps/backend/AGENTS.md`, `apps/web/AGENTS.md`, and `apps/android/AGENTS.md` with local ownership and dependency rules, a working example for each workspace, and relevant verification commands. Document where a new endpoint, client call, or screen goes by following an existing implementation. Link to `ARCHITECTURE.md` for D1, R2, and live-update transport. Keep shared rules in one place. Repository guides make the conventions available without relying on any contributor's installed skills.

## Risks and mitigations

- Moving HTTP or SQL code can change validation precedence, authorization, retries, or races. Move one feature at a time and verify behavior through the existing NestJS and local D1 integration harness.
- Android state can survive past the session or target that created it. Verify sign-in expiry, route changes during in-flight requests, foreground recovery, and a retried point after a lost response.
- Moving web query code can fork cache state or reintroduce stale results. Verify one query identity across detail and scoreboard, plus missed and out-of-order notifications.
- File moves can break direct test imports, the Android activity declaration, and generated token paths. Check the existing build and generation entry points with each affected workspace.

## Rollout

Land the backend, web, and Android work in independently verifiable slices. Finish the workspace guides against the actual resulting tree. API and storage compatibility allow the current clients and API to interoperate during rollout and allow reverting to the previous build.
