## Why

Competition writes, cache updates, and phone screen state currently span HTTP handlers and UI code. A second source of refreshes would make it easier for a late response to replace saved state and harder to check that scoring still follows the same rules.

## What Changes

- Give competition reads and commands a clear owner in NestJS. Encapsulate the D1 write sequences that enforce scoring, rematches, and terminal transitions.
- Give the web and Android phone competition flows one way to apply saved changes and refresh the current view. Extract pure functions where they remove duplicated decisions.
- Audit registration, friendships, avatars, deployment adapters, the web prototype, tests, and Wear OS. Refactor each only where the audit identifies a concrete improvement that can be verified.
- Keep this a behavior-preserving branch that can be reviewed and released independently of a later live-update change.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

NestJS, the web dashboard, the Android phone app, and local integration tests are the main implementation surfaces. Cloudflare Access, Worker intercepts, D1 and R2 ownership, the public API, and the Wear OS app retain their current contracts. This change introduces no data migration or transport.
