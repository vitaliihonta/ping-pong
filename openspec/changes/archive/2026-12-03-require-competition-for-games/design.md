# Design

## Context

D1 stores standalone games in `games` and competition games in `competition_games`. The latter already requires a competition foreign key and two players from its roster. Competition creation currently accepts `playerIds`, and list and detail responses omit names.

## Goals / Non-Goals

**Goals**

- Enforce game ownership through the existing competition routes and D1 constraints.
- Upgrade existing databases so both clients can require a name on every competition response.

## Decisions

- Retire the standalone NestJS controller, queries, DTOs, and table. The remaining competition routes enforce registered-player access and open-competition and roster checks. D1 continues to enforce competition and roster references. NestJS continues to send Kysely-compiled queries through the private Worker entrypoint.
- Add a required `name` string to the competition creation request and the create, list, and detail response models. Trim and validate on the server and enforce a non-blank name in storage. Use the existing competition ID for routing. Names can repeat.
- Use `Competition <id>` for legacy names. The full ID makes backfill deterministic and distinguishes legacy competitions that share a creation date.
- Replace standalone navigation on web and Android phone with the competition list. Route old web game links to that list and remove the old API endpoints. Web and Android phone show the name on list and detail screens. Wear OS keeps its existing Data Layer contract.

## Risks / Trade-offs

- Dropping `games` permanently removes manual results. Confirm the migration fixtures contain both game types and verify that the removal affects only standalone games.
- Legacy clients send creation requests without a name. Coordinate deployment and require the updated Android client for competition creation after cutover.
- D1 foreign keys reference competitions from roster and game tables. Exercise the migration on a populated local D1 database and verify the full relationship chain, including recorded scoring actions, after enforcing the name constraint.

## Migration Plan

1. Add a forward D1 migration under `deploy/migrations` that backfills names, enforces the name constraint, and drops `games`. Preserve the existing migration files.
2. Run the migration and deploy the API and web changes in one coordinated cutover. Release the matching Android build for the changed request and response contract.
3. Verify reads and writes immediately after rollout. Recovery after the destructive migration requires restoring pre-cutover data or deploying a forward fix. Reverting the application alone cannot recover deleted results.

The base requirements are still in active OpenSpec changes. Sync or archive the originating changes before syncing or archiving this change so its deltas have the intended base.
