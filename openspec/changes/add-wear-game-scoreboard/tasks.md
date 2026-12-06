# Tasks

## 1. Android phone bridge

- [ ] 1.1 Publish an account-bound reference after game creation. Verify creator discovery, invitation resolution and rematch targeting on a paired device.
- [x] 1.2 Serve authorized snapshots and forward game-scoped actions through the existing competition repository. Verify duplicate requests, stale corrections, account mismatch and disconnect.

## 2. Wear OS

- [x] 2.1 Implement game selection, live scoreboard and read-only states. Verify the invitation still supports Open on phone and reopening after reconnect uses current state.
- [x] 2.2 Add one +1 per player and labeled eligible corrections. Verify uncertain writes, terminal results, sign-out and older peers. Build and lint both Android targets.

## 3. Cross-device verification

- [ ] 3.1 Create on a phone, open both players’ paired watch views, score and correct from the organizer’s watch, then score from web. Verify all connected scoreboards converge after disconnect and reconnect.

## Verification

The Android emulators exercised the watch screens and phone bridge against isolated D1 using a simulated watch link. Creator discovery, invitation resolution, rematch targeting, reconnect, stale correction rejection, sign-out and legacy invitation handoff passed. Retrying after a lost or malformed reply applied the point once. A browser observed the saved watch changes and the watch picked up a browser point. Paired Wear OS Data Layer checks remain under 1.1 and 3.1.
