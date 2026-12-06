# Tasks

## 1. Android phone bridge

- [ ] 1.1 Publish an account-bound reference after game creation. Verify creator discovery, invitation resolution and rematch targeting on a paired device.
- [ ] 1.2 Serve authorized snapshots and forward game-scoped actions through the existing competition repository. Verify duplicate requests, stale corrections, account mismatch and disconnect.

## 2. Wear OS

- [ ] 2.1 Implement game selection, live scoreboard and read-only states. Verify the invitation still supports Open on phone and reopening after reconnect uses current state.
- [ ] 2.2 Add one +1 per player and labeled eligible corrections. Verify uncertain writes, terminal results, sign-out and older peers. Build and lint both Android targets.

## 3. Cross-device verification

- [ ] 3.1 Create on a phone, open both players’ paired watch views, score and correct from the organizer’s watch, then score from web. Verify all connected scoreboards converge after disconnect and reconnect.
