# Proposal

## Why

Voice status text takes up space on the Wear OS points page where players need to read the score at a glance.

## What Changes

- Replace routine voice status text on the points page with a circular indicator using distinct Uchiha theme colors for listening, recording a command, and waiting for a response.
- Keep the three states distinguishable without color alone. Keep preview results and actionable errors on the game actions page.

## Capabilities

### New Capabilities

### Modified Capabilities

- `wear-voice-scoring` gains a glanceable voice status indicator on the watch scoreboard.

## Impact

The Wear OS scoreboard, its voice state holder, and shared theme tokens are affected. Web, Android phone, and backend voice interfaces keep their existing contracts.
