# Design

## Context

D1 records ordered game events and command links. The existing `history` field on a game read contains organizer-only correction targets. The correction query also filters out locked games, so the timeline needs a separate authorized read.

## Goals / Non-Goals

**Goals**

- Return the effective rally sequence for one game and identify the exact saved version it represents.
- Reuse the same history rules for correction calculation and the visible timeline.

**Non-Goals**

- Raw audit events, correction controls on the timeline, and a Wear OS timeline are outside this change.

## Decisions

1. Add `GET /api/competitions/:id/games/:gameId/history` with the same registered-player access as the scoreboard. Check that the selected game belongs to the competition. Return `gameId`, `historyVersion`, and rallies in play order with the scoring player ID and cumulative scores keyed by player ID. Read the version, participants, saved score, and relevant events from one consistent D1 read through the existing NestJS binding gateway. The current schema already supports the query.
2. Read committed point awards and undo/redo links for the selected game, including completed and locked games. Reuse the current correction replay semantics for applying, undoing, and redoing commands. Keep explicit abandonment in replay where it affects correction order, then omit it from the displayed rallies. Produce cumulative totals from the resulting applied point sequence and verify they match the stored score. Resolve player labels against the current competition roster in each client.
3. On web and Android phone, fetch only when a scoreboard is selected. Key cached results by viewer, competition, game, and history version. Render a response only if its version and game match the accepted scoreboard snapshot. When a history read is ahead, request the current competition detail. When it lags, retry through existing refresh handling. Keep score and controls usable during loading or failure. Discard stale work on rematch, game switch, or account change.

## Risks / Trade-offs

- Long deuce games produce longer timelines. Keep reads scoped to the selected game and render rows efficiently on both clients without dropping counted rallies. Competition detail remains lightweight.
- Duplicate or reordered responses can show a misleading old score. Verify version checks across points, winning-point undo and redo, and a rematch while a history fetch is in flight.
