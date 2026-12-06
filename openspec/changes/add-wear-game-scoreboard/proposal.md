# Proposal

## Why

The existing invitation handoff opens a game on the phone. Players want to follow a phone-created game and record points on their wrists.

## What Changes

- Offer the exact saved game on the starter’s paired watch and through the opponent’s invitation.
- Display live names, score and outcome. Give the game organizer two +1 buttons and eligible Undo and Redo actions.

## Capabilities

### New Capabilities

- `wear-game-scoreboard` covers paired game discovery, live viewing and organizer controls.

### Modified Capabilities



## Impact

Extends the Data Layer handoff in `improve-competition-game-experience` and consumes `assign-game-organizers` and `record-game-event-history`. Android phone owns authentication. Web reflects saved watch changes through its existing revision flow.
