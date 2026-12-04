## Context

The API stores points and elapsed-time timestamps. Neither client tracks sets separately inside a game. Shared Uchiha tokens already provide amber and red timer colors.

## Goals / Non-Goals

Keep focus on the players, points, and scoring buttons. Voice prompts are outside this change.

## Decisions

- Interpret the backlog's sets as combined saved points. Show the reminder when an active game has a positive total divisible by the target-specific cadence. The reminder remains visible until another point is saved and is reproducible on reload. Use the same cadence at deuce.
- Keep visible terminal labels and the winner treatment. Use a screen-reader label for the live clock and semantic announcement for the reminder. Keep abandonment confirmation and scoring permissions.
- Apply these presentation rules in React and Compose. There is no change to the client-to-API or phone-to-watch contract.

## Risks / Trade-offs

A prompt is tied to the current saved score and can appear on a refresh at that score. That lets resumed games present the same information as the active session.
