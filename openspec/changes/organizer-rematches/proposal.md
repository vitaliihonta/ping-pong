## Why

Anyone can start a rematch today, but only the competition organizer can score or abandon it. Restricting Rematch to that organizer makes the action match the permissions for running the new game.

## What Changes

- **BREAKING** The rematch endpoint returns 403 to registered callers other than the competition organizer.
- Web and Android phone only show Rematch to that organizer for a finished game in an open competition.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` restricts who can start a rematch.

## Impact

NestJS enforces the rule and both scoreboard clients use the existing organizer ID. The Wear OS companion has no rematch action. The existing HTTP route, persistence model, and transport still apply.
