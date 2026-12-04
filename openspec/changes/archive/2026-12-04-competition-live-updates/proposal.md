## Why

Android and web can show different saved scores or game lists until someone refreshes. A competition viewed on two devices should converge on the latest saved state while both screens are open.

## What Changes

- Update open competition details and scoreboards on Android phone and web when a saved game is added, rematched, scored, finished, or abandoned, or when the competition ends.
- Authenticate each live connection and reconcile with the existing HTTP read on connect, resume, and notification loss.
- Introduce a private per-competition fan-out adapter. Keep point, rematch, and other writes on their existing authenticated HTTP routes.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` adds live competition and game updates and defines recovery behavior.

## Impact

NestJS and D1 supply a versioned competition snapshot. The Cloudflare Worker will use a separate Durable Object binding for event fan-out. React and Android phone gain a foreground subscription. Wear OS, global list browsing, and friendships are outside the first release. Implement after the application refactor establishes the shared save-and-refresh paths.
