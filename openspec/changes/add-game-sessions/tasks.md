# Tasks

## 1. D1 persistence and private Worker gateway

- [ ] 1.1 Add the versioned session, roster, game, and point action migration. Verify constraints and confirm that applying it to an isolated D1 database preserves existing standalone games.
- [ ] 1.2 Add the private atomic batch operation. Verify parameter validation, private routing, rollback when a statement fails, and compatibility with existing single-statement requests.

## 2. NestJS API

- [ ] 2.1 Add authenticated session creation, listing, and detail routes. Verify atomic roster creation, minimum roster size, duplicate and unknown player rejection, and access for registered players.
- [ ] 2.2 Add session game creation. Verify that a registered caller can select two other roster members, both targets work, and invalid players, targets, and ended sessions are rejected.
- [ ] 2.3 Implement organizer-only scoring, tie and winner calculation, and point action deduplication. Exercise 11- and 21-point games through the D1-backed API, including equal scores, a one-point lead at the target, a winning two-point lead, unauthorized requests, replay, and mismatched action ID reuse.
- [ ] 2.4 Implement explicit organizer-only closure. Verify that it preserves finished games, abandons in-progress games with saved scores, and rejects new games and points afterward. Exercise overlapping scoring and closure requests and confirm that repeated closure preserves the original end time.

## 3. Responsive web

- [ ] 3.1 Add Sessions navigation, listing, roster creation, session detail, and game setup. Verify that a registered player can select a roster, create a game, and see it in session detail at a phone viewport.
- [ ] 3.2 Add the scoreboard, organizer point controls, refresh, and closure confirmation. Verify the player view, pending and retry feedback, and the tied, won, and abandoned states.

## 4. Android phone

- [ ] 4.1 Add the session API calls and Compose navigation, roster selection, session detail, and game setup. Verify on an Android emulator that a registered player can create and reopen a session and add a game.
- [ ] 4.2 Add the Compose scoreboard, organizer actions, refresh, and closure confirmation. Verify that navigation and refresh show the saved score and that retrying an ambiguous point response uses the original action identifier.

## 5. Cross-client verification

- [ ] 5.1 Create a session and game on web, then score the game to a win on Android. Add a second game, give it a partial score, and end the session from web. Refresh both clients and verify that they agree on the winner, abandoned game and partial score, and ended session state.
