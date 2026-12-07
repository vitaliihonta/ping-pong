# Design

## Context

On web and Android phone, **Exit Game** is local navigation. Game scoring and rematch creation use the authenticated competition API. The paired watch receives a saved game snapshot from the phone and submits its writes through the same phone session. The competition revision already drives refresh after writes.

## Goals / Non-Goals

**Goals**

- Make shared dismissal durable, idempotent, and scoped to the currently viewed result.
- Reconcile missed updates without sending a player away from a result they later reopen.

**Non-Goals**

- Result acknowledgement by the opponent, competition closure, and changes to score correction rules are outside this action.

## Decisions

1. Add `POST /api/competitions/:id/games/:gameId/dismiss` with the expected game history version. The authenticated game organizer is the only writer. Require a saved winning result at that version with no rematch. In one D1 batch, conditionally persist the dismissal and advance the competition revision once. The pair of game ID and expected history version identifies the write, so retrying the same saved dismissal returns its existing acknowledgement. NestJS owns authorization and parameterized D1 queries through the private binding gateway. Return the committed revision through the existing Worker notification contract. Use an additive migration for nullable dismissal revision and result version columns on the game projection.
2. Expose a dismissal revision on game reads only for the matching finished result. Keep the saved game, eligibility for undo, and rematch behavior intact. On web and Android phone, apply a newer dismissal only to a participant viewing that game. Track the revision from when the selected view was opened. If the view opens without a known revision, use its first fresh snapshot as baseline. Preserve that baseline across reconnects while the same view stays selected. Reuse snapshot reconciliation and let an already-saved rematch take precedence when both changes arrive together. Use a foreground detail refresh for a selected eligible result in an ended competition, where the normal live stream is inactive.
3. Extend the shared Android watch snapshot with an optional dismissal revision and a Finish capability flag. Relay a Finish request with its game reference and expected version through the phone's authenticated client. The watch applies the same baseline rule and returns to game selection. A watch with an older phone keeps local navigation, and an older watch can ignore new snapshot fields. The phone and watch surface uncertain delivery and reconcile the same expected version rather than submitting a new result.

## Risks / Trade-offs

- A winning point can be undone or a rematch can be saved before dismissal commits. Validate inside the conditional write, keep the old result version attached to any acknowledged dismissal, and refresh after a rejected request.
- A missed or duplicate revision hint can arrive after the player changes views. Scope navigation to the selected game, current account, and view baseline. Keep normal polling and reconnect reads as recovery paths.

## Migration Plan

1. Apply the additive D1 migration before releasing NestJS code that reads the new fields. Existing rows start without a dismissal.
2. Release the API and clients. Verify older paired peers can still open and score games. A rollback can leave the additive columns in place.
