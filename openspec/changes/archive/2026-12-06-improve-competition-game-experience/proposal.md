# Proposal

## Why

When an organizer starts a rematch, the other participant can stay on the finished scoreboard even though the next game is ready. Players also need a direct way to open a game invitation, and the competition creation form makes them choose between two pieces of the same suggested name.

## What Changes

- When the organizer starts a rematch, take a participating player who is viewing the source scoreboard to the new scoreboard on web and Android. Use the existing live-update and snapshot recovery path, with a saved link from the finished game to its rematch so clients can identify the correct target. Keep spectators and viewers of unrelated games on the screen they selected.
- When a new competition game is saved, generate an invitation for each selected player other than the creator. Notify invited players in both the web and Android apps. Use a dismissible in-app banner as the proposed web presentation and a non-blocking pop-up on Android. Both offer **Open game** to take the player directly to the saved scoreboard. On a paired Wear OS device, provide a path to open that game on the phone.
- In the web and Android **Create a competition** form, replace the date and roster suggestions with one button that fills the editable competition name. For two players, combine the matchup and local date, for example **Alex vs. Sam · Dec 4**. For a larger roster, the proposed default is to combine the existing roster summary and local date. Show the suggestion once at least two players are selected.

## Capabilities

### New Capabilities

- `game-invitations` covers participant notifications and opening the invited game on supported devices.

### Modified Capabilities

- `competitions` updates rematch navigation for participating viewers and consolidates the competition-name suggestion.

## Impact

React and Compose update competition naming and scoreboard navigation. NestJS and D1 supply the saved rematch relationship and recipient-specific invitation data. The existing per-competition event stream serves viewers already on that competition. Invitation delivery also needs to reach signed-in players who are elsewhere in the app. Wear OS uses the paired phone for game navigation.

## Follow-up candidates

- Deliver notifications while the Android app or browser is closed.
- Invite a rematch participant who was away from the source scoreboard.
