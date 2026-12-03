## Why

The play screen repeats status information while the points and controls compete for attention. Players also need an on-screen reminder at the agreed scoring intervals.

## What Changes

- Remove the visible Scoreboard heading and standalone Live badge. Use an amber timer during play and a red timer when stopped, with accessible status text.
- Give Abandon game a prominent destructive action and preserve confirmation.
- Show a Switch hands reminder at positive multiples of two total points in games to 11 and five total points in games to 21.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` changes the scoreboard presentation and adds a reminder.

## Impact

The web and Android phone scoreboards use the game state already returned by NestJS. The Wear OS companion and API need no changes.
