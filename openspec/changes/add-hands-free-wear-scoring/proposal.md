# Proposal

## Why

A player holding a paddle should be able to record successive rallies without operating the watch after each point.

## What Changes

- Arm voice once per game and recognize both point-first and name-first commands in English, Ukrainian and Czech.
- Use the watch’s native recognition service, resolve names within the active game and acknowledge committed changes.
- Test hands-free feasibility early on physical watches in all three languages.

## Capabilities

### New Capabilities

- `wear-voice-scoring` covers spoken commands and feedback during play.

### Modified Capabilities



## Impact

The feasibility trial can begin independently. Integration uses `add-wear-game-scoreboard` for authenticated actions through the phone. Web and backend consume the same saved points and corrections.
