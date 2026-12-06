# Design

## Context

React detail and scoreboard share a viewer-scoped competition query. The Android phone shares a competition state holder and already retains pending point IDs.

## Goals / Non-Goals

Keep correction state in those existing paths so navigation, reconnection and live hints converge on the same saved result.

## Decisions

Consume the eligibility, target label and history sequence supplied by record-game-event-history. Send the displayed target, sequence and a stable action ID. Tie pending state to account, game and action. Hide authority-only controls for other viewers and disable an unavailable direction for the organizer.

Apply only a current saved snapshot. A conflict refreshes eligibility and requires a new gesture. A timeout preserves the original identity for retry. Recompute terminal styling, elapsed time and switch-hands reminders with the existing scoreboard projection.

Expose the saved game sequence as `historyVersion` on all game projections. Both clients use it to order game snapshots and write responses, including score decreases and reopened games. Eligible correction targets remain organizer-only.

## Risks / Trade-offs

A winning-point undo changes several UI states → exercise finish, reopen and redo on both clients while the other client observes.
