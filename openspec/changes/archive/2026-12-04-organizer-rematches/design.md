## Context

The competition organizer owns scoring and abandonment across all games. Game records also store their creator, and any registered player may create a game for the competition roster.

## Goals / Non-Goals

Bring the rematch action into line with scoring authority. Regular game creation continues to accept any registered caller.

## Decisions

- Enforce the competition organizer check in the NestJS rematch handler using the same helper as scoring and abandonment. Return the existing 403 organizer error. D1 still checks that a competition is open when inserting the game.
- In the web scoreboard and Android phone scoreboard, gate Rematch with the existing organizer flag and the existing eligibility conditions. Older clients that still show Rematch receive the API error.
- Keep the existing route and response shape. There are no storage or watch-to-phone contract changes.

## Risks / Trade-offs

The source game's creator can differ from the organizer. Authorization follows the competition role so the person starting the rematch can score it.
