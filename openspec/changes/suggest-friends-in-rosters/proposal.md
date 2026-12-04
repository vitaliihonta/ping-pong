## Why

Organizers often play with people they already know. The creation form currently asks them to find each player in the full directory every time.

## What Changes

- Place accepted friends in a suggested roster group and preselect them for review.
- Keep suggestions individually removable and keep every registered player available for manual selection.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` uses accepted friendships to suggest roster members.

## Impact

The web and Android phone competition creation forms use their own signed-in player's friendship list. NestJS uses the existing relationship and competition endpoints. Wear OS has no roster picker.
