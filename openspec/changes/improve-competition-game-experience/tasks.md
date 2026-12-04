# Tasks

## 1. NestJS and D1

- [ ] 1.1 Add an additive migration for rematch provenance, creation revision, and recipient-indexed invitations. Verify that migration preserves old games and gives them empty provenance.
- [ ] 1.2 Save rematch provenance and the revision in the existing game write batch, and return it through the competition snapshot. Verify that a separate game with the same pairing never appears as a rematch and a rejected write advances neither the snapshot nor its revision.
- [ ] 1.3 Save recipient invitations atomically with ordinary game creation and add authenticated list and acknowledgment routes. With the isolated D1 suite, verify both-recipient creation, creator exclusion, rejected writes, recipient isolation, bounded results, and idempotent acknowledgment.

## 2. React web

- [ ] 2.1 Update the shared competition snapshot model and follow a saved rematch from the active scoreboard. Verify a participant follows it once after reconnect while spectators, unrelated scoreboards, and reopened history keep their selection.
- [ ] 2.2 Add the viewer-scoped foreground invitation query and banner in the signed-in shell. Verify opening the exact game, dismissal, failed-open recovery, and account switching at desktop and mobile widths.
- [ ] 2.3 Replace the existing name suggestions with one button. Verify roster changes, the local date, hidden state below two players, and editing after applying the suggestion.

## 3. Android phone

- [ ] 3.1 Decode rematch provenance and reconcile the active scoreboard through the competition state holder. Verify duplicate updates, reconnect, unrelated games, and history navigation.
- [ ] 3.2 Add the invitation repository and foreground state, show the Compose pop-up, and route its action to the saved scoreboard. Verify missed invitations on resume and that a sign-out clears notices and pending navigation.
- [ ] 3.3 Add the combined competition-name button. Verify the two-player and larger-roster formats, manual edits, and roster changes on an emulator. Run phone debug assembly and lint.

## 4. Wear OS handoff

- [ ] 4.1 Mirror the pending reference to a paired watch and implement the phone-side handoff with recipient verification. Verify success, unpaired or unreachable phone, account mismatch, and clearing the watch state after dismissal. Run Wear debug assembly and lint.

## 5. Cross-device verification

- [ ] 5.1 Apply the migration in staging before the API rollout. With two approved players, verify that a web organizer's rematch moves the Android participant, that an Android-created game notifies an invited web player elsewhere in the app, and that a watch handoff opens that player's game on the phone.
