# Proposal

## Why

Games can currently be recorded through two independent flows. Requiring a competition gives each game a roster and scoring context, and names help players identify competitions on both clients.

## What Changes

- **BREAKING** Remove standalone game creation, browsing, and manual score closure. Permanently delete all existing standalone games and their scores during the D1 migration.
- Keep game creation and rematches within open competitions.
- **BREAKING** Require a non-blank name when creating a competition and include it on competition reads.
- Give existing competitions deterministic names based on their IDs and show competition names on web and Android phone.

## Capabilities

### New Capabilities

### Modified Capabilities

- `games` — Remove standalone game requirements from the pending `add-player-registration-and-sessions` spec.
- `competitions` — Require named competitions and specify the game ownership invariant and legacy data migration. This builds on the pending `add-game-sessions` spec.

## Impact

- NestJS and D1 retire the standalone game API and table and add a required competition name. The existing D1 bridge remains the persistence boundary.
- Web and Android phone use competitions as the entry point for playing and browsing games and add a name field to competition creation.
- Wear OS has no standalone game or competition flow. The paired watch contract is unchanged.
