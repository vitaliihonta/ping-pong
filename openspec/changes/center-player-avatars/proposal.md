## Why

A portrait image can size the web avatar's grid track taller than its circular frame. The frame then clips the top of the image instead of displaying its center.

## What Changes

- Fit player photos to the exact dimensions of the circular avatar frame and crop around the image center.
- Keep initials centered when the photo is absent or unavailable.

## Capabilities

### New Capabilities

### Modified Capabilities

- `player-registration` specifies the centered avatar display.

## Impact

The shared React avatar styling serves the player directory, rosters, and scoreboards. Android phone already uses a fixed frame with a center crop. NestJS photo normalization and storage are unchanged. Wear OS is unaffected.
