# Tasks

## 1. Backend and D1

- [ ] 1.1 Add the nullable dismissal columns and organizer-only endpoint. Verify existing rows, stale version rejection, unauthorized callers, retries, and a race with undo or rematch against isolated D1.
- [ ] 1.2 Expose the saved dismissal revision and publish the existing competition revision hint. Verify that a retry advances the revision once and a client can recover by fetching the snapshot after a missed hint.

## 2. Web

- [ ] 2.1 Add the Finish action and apply newer saved dismissals to matching participant views while preserving local exit. Verify an intentionally reopened result, spectator and unrelated game views, ended-competition refresh, and rematch precedence. Run the web type check and production build.

## 3. Android phone and Wear OS

- [ ] 3.1 Add the phone client action and snapshot-driven navigation. Verify that a selected result closes after foreground recovery and remains accessible on deliberate reopen.
- [ ] 3.2 Extend the Data Layer snapshot and relay. Add Finish to the organizer's watch actions and return participant watches to game selection on confirmed dismissal. Verify uncertain delivery, disconnect and reconnect, and older peers. Build and lint the mobile and wear targets.

## 4. Cross-client verification

- [ ] 4.1 Complete games with the two players on different clients. Finish once from web and once from a paired watch. Verify both participants' matching views close, a disconnected view reconciles, and spectators and other games stay in place. Reopen the result and start a rematch.
