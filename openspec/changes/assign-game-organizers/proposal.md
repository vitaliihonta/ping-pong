# Proposal

## Why

A roster member who starts a game needs authority to score it and start its rematch even when someone else runs the competition.

## What Changes

- **BREAKING** Require the authenticated starter to play against a distinct roster member.
- **BREAKING** Authorize scoring and rematch creation by the saved game creator. Require the rematch starter to play in the returning pair.
- Expose the participating starter as game organizer on web and phone from the first game after cutover.

## Capabilities

### New Capabilities



### Modified Capabilities

- `competitions` updates game setup, scoring and rematch eligibility.

## Impact

NestJS enforces the rule using the existing D1 creator ID. React and Android phone update controls. The paired Wear scoreboard and event-history corrections consume the same ownership rule in their respective changes.
