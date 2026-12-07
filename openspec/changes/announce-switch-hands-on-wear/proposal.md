# Proposal

## Why

Players can miss the switch-hands reminder when they are looking at the table instead of the phone or browser.

## What Changes

- Play a short spoken “Switch hands” cue on Wear OS when a newly saved score reaches the existing reminder boundary.
- Play it for either participant viewing the game. Keep refreshes, historical results, and corrections from replaying a cue that has already been heard.
- Use a brief vibration when watch speech is unavailable. Keep the existing web and Android phone reminders.

## Capabilities

### New Capabilities

### Modified Capabilities

- `wear-game-scoreboard` gains an audible switch-hands reminder.

## Impact

Android phone includes the current reminder condition in its authorized watch snapshot. Wear OS plays the cue locally and excludes its own speech from microphone capture. Web and backend interfaces are unaffected.
