# Tasks

## 1. Android phone bridge

- [x] 1.1 Publish an account-bound reference after game creation. Verify creator discovery, invitation resolution and rematch targeting on a paired device.
- [x] 1.2 Serve authorized snapshots and forward game-scoped actions through the existing competition repository. Verify duplicate requests, stale corrections, account mismatch and disconnect.

## 2. Wear OS

- [x] 2.1 Implement game selection, live scoreboard and read-only states. Verify the invitation still supports Open on phone and reopening after reconnect uses current state.
- [x] 2.2 Add one +1 per player and labeled eligible corrections. Verify uncertain writes, terminal results, sign-out and older peers. Build and lint both Android targets.
- [x] 2.3 Split the round scoreboard into swipeable points and management pages. Verify the organizer is on the left for both viewers.

## 3. Cross-device verification

- [x] 3.1 Create on a phone, open both players’ paired watch views, score and correct from the organizer’s watch, then score from web. Verify all connected scoreboards converge after disconnect and reconnect.

## Verification

The Android emulators exercised the watch screens and phone bridge against isolated D1 using a simulated watch link. Creator discovery, invitation resolution, rematch targeting, reconnect, stale correction rejection, sign-out and legacy invitation handoff passed. Retrying after a lost or malformed reply applied the point once. A browser observed the saved watch changes and the watch picked up a browser point.

A round Wear OS emulator with a simulated phone verified vertical swipes, both point targets, organizer-left placement for both viewers, Undo and Redo, read-only viewing, and Open on phone. The points page stayed clear of status text after scoring and disconnecting. The actions page showed the game result and disconnection status.

The author reported that the companion worked on a paired Galaxy Watch, noted a delay between the phone and watch, and approved closing the manual checks.
