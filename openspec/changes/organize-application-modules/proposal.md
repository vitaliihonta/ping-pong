# Proposal

## Why

The previous refactor centralized competition behavior, but the backend and phone still mix transport, data access, and application logic in large files. Give each responsibility a predictable home and document the conventions so future contributors and coding agents can follow them.

## What Changes

- Organize NestJS by capability. Give each controller, service, DAO, and gateway client its own file, with services coordinating use cases and DAOs owning D1 queries and batches.
- Group Android phone code into app, UI, and data packages. Split the remote client and replace the single app-wide state holder with focused session, player directory, and competition state holders. Competition detail and scoreboard share competition state.
- Refine the web dashboard's existing Feature-Sliced Design layout. Separate endpoint clients, TanStack Query configuration, and route presentation while keeping shared competition reconciliation in one place.
- Add development guidelines for coding agents and contributors. The root guide routes contributors to workspace-specific guides that describe code ownership, dependency direction, examples, and verification.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- Backend changes cover NestJS module wiring, player and friendship workflows, avatar storage coordination, competition persistence, and integration test imports. Existing API contracts, D1 schema, and private Cloudflare gateways are preserved.
- The web dashboard and Android phone app change their internal structure while preserving navigation, sign-in, data, and live scoring across clients.
- The Wear OS companion remains the existing shell. This round adds no watch-to-phone contract.
- Repository documentation changes cover the root and workspace `AGENTS.md` files and architecture references affected by the new structure.
