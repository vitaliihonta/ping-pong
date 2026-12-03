## Why

Organizers currently start with an empty roster and name. Simple defaults shorten setup while preserving the choice to organize without playing.

## What Changes

- Preselect the signed-in organizer and let them deselect themselves.
- Offer editable competition names based on the local date and the chosen roster.
- Keep opening the saved competition after creation and present a compact back arrow with an accessible Back to competitions label.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` adds defaults and navigation to the creation experience.

## Impact

React and the Android phone app change their creation forms and competition details. NestJS continues to validate the confirmed name and roster. The Wear OS companion is unaffected.
