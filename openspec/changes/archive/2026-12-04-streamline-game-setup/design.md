## Context

Both clients receive the full competition roster and post two player IDs and a target to start a game.

## Goals / Non-Goals

Make every open competition's game action immediately visible. Preserve the target choice and scoreboard navigation.

## Decisions

- Use the existing roster order for the automatic pairing and display both names. A game can still be started by any registered caller.
- Require distinct selections for larger rosters. Display the form immediately before the roster on both clients.
- Keep the existing API payload and server validation. The watch-to-phone contract is unaffected.

## Risks / Trade-offs

The two-player order is fixed by the saved roster order. Game outcome and scoring permissions do not depend on this display order.
