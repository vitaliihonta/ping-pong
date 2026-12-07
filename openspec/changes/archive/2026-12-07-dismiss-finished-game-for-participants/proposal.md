# Proposal

## Why

After a game has a winner, exiting the scoreboard currently navigates only on the device that pressed the button. The other player can be left looking at the completed scoreboard.

## What Changes

- Let the game organizer select **Finish** after the winning result is saved. Close the currently open game view for both participants on web, Android phone, and paired Wear OS.
- Return web and phone viewers to the competition and watch viewers to the game selection screen. Keep the saved game available for review and rematch.
- Let a participant leave their own view without affecting the other player. Apply a missed shared dismissal when the same open view reconnects.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` gains organizer-controlled dismissal of a completed game view on web and Android phone.
- `wear-game-scoreboard` follows the same saved dismissal through the paired phone.

## Impact

NestJS owns the dismissal, and D1 persists it with the competition revision. The web and Android phone clients follow the existing live snapshot path. The paired phone forwards dismissal state to Wear OS over the existing Data Layer.
