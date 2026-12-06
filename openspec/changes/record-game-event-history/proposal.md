# Proposal

## Why

A saved score cannot explain a comeback or a disputed last point. Players need recoverable mistakes and future achievements need a reliable rally order.

## What Changes

- Record game creation, points, automatic outcomes, abandonment, corrections and rematch relationships in commit order.
- Expose organizer-only undo and redo with shared per-game history. Lock corrections when a rematch starts or the competition ends.
- **BREAKING** Clear existing competitions, games and their dependent records once at cutover. Preserve players and friendships. Record every new game from its creation at 0–0.

## Capabilities

### New Capabilities

- `game-history` covers replayable game events and corrections.

### Modified Capabilities



## Impact

Builds on `assign-game-organizers`. NestJS and D1 supply the common contract for web, phone and watch. Achievement definitions and presentation are future work.
