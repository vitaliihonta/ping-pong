# Proposal

## Why

Players can see individual results in a competition but have to count wins themselves to see how each roster member is doing.

## What Changes

- Show each roster member's total game wins in the current competition on web and Android phone, including players with zero wins.
- Count completed rematches as separate games and update totals when correcting a winning point changes the result.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` gains win totals in the competition detail roster.

## Impact

The web and Android phone competition detail views derive the totals from their existing saved game data. The backend, API, database, and Wear OS contracts are unaffected.
