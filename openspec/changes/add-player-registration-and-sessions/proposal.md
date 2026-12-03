# Proposal

## Why

Give the private friend group a way to register on mobile web and Android, play a game together, and share its final result.

## What Changes

- Support the trial through the mobile-friendly web app on iPhone and the native Android app. The Android tester creates and closes a game, and the iPhone tester views it in the browser.
- Admit approved testers to the private deployment and let each register one player profile with a verified email and display name.
- Show the player directory and all open and closed games to registered players.
- Let a player start a game with one other registered player and let only the creator close it with one final score per player.
- Reserve sessions for grouping games in a later release.
- Keep match records, live scoring, SMS verification, and watch workflows outside this release.

## Capabilities

### New Capabilities

- `player-registration` — Private access, player profile registration, and the shared directory.
- `games` — Create, browse, and close two-player games.

### Modified Capabilities

## Impact

- The responsive React web app and Compose Android phone app use the shared NestJS API.
- The Worker admits multiple approved identities and forwards the verified identity to the backend. NestJS owns persistence and sends queries to a private Worker entrypoint bound to D1.
- Deploy D1 migrations for player profiles and games.
- Wear OS is outside the feature scope.
