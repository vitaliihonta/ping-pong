## Why

The current header shows both top-level links inline on every screen. A compact phone header gives the competition and scoring screens more room, while a desktop sidebar keeps the destinations visible.

## What Changes

- Use a labeled hamburger menu on mobile web and Android phone.
- Use a persistent sidebar on desktop web with the current destination indicated.

## Capabilities

### New Capabilities

- `app-navigation` describes the authenticated app's top-level navigation.

### Modified Capabilities

## Impact

The React and Android phone shells change layout and keep the same destinations. This change uses no new APIs or storage. The Wear OS companion retains its own navigation.
