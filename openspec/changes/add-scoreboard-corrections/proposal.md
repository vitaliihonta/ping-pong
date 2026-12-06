# Proposal

## Why

An organizer who spots a mistake on another device needs to correct the same saved game.

## What Changes

- Expose labeled Undo and Redo on web and Android phone scoreboards.
- Reconcile corrections, game status and availability across devices.

## Capabilities

### New Capabilities



### Modified Capabilities

- `competitions` gains shared correction controls on web and phone.

## Impact

Depends on `record-game-event-history`. Uses existing React and Compose snapshot flows. The paired watch gets its controls in `add-wear-game-scoreboard`.
