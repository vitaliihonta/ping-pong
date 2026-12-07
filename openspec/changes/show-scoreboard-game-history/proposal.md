# Proposal

## Why

The scoreboard shows the current result but gives players no way to see how the score developed during or after a game.

## What Changes

- Show a point-by-point history below the overall score for active and completed games on web and Android phone.
- Show who scored and the resulting score after each counted rally. Reflect undo and redo in the displayed sequence.
- Allow anyone who can view the scoreboard to read the history.

## Capabilities

### New Capabilities

### Modified Capabilities

- `game-history` gains a read-only rally timeline on web and Android phone scoreboards.

## Impact

NestJS serves the effective rally sequence for one game from the existing D1 history. The web and Android phone scoreboard clients fetch it for the selected game. The Wear OS and phone-to-watch interfaces are unaffected.
