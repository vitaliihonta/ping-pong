# Tasks

## 1. D1 persistence and private Worker gateway

- [x] 1.1 Add the versioned competition, roster, game, and point action migration. Verify constraints and confirm that applying it to an isolated D1 database preserves existing standalone games.
- [x] 1.2 Add the private atomic batch operation. Verify parameter validation, private routing, rollback when a statement fails, and compatibility with existing single-statement requests.

## 2. NestJS API

- [x] 2.1 Add authenticated competition creation, listing, and detail routes. Verify the free-form type, atomic roster creation, minimum roster size, duplicate and unknown player rejection, and access for registered players.
- [x] 2.2 Add competition game creation. Verify that a registered caller can select two other roster members, both targets work, and invalid players, targets, and ended competitions are rejected.
- [x] 2.3 Implement organizer-only scoring, tie and winner calculation, and point action deduplication. Exercise 11- and 21-point games through the D1-backed API, including equal scores, a one-point lead at the target, a winning two-point lead, unauthorized requests, replay, and mismatched action ID reuse.
- [x] 2.4 Implement explicit organizer-only closure. Verify that it preserves finished games, abandons in-progress games with saved scores, and rejects new games and points afterward. Exercise overlapping scoring and closure requests and confirm that repeated closure preserves the original end time.

- [x] 2.5 Add the rematch endpoint. Verify the copied players and target, original result, registration requirement, and rejection for ineligible source games and ended competitions.

## 3. Responsive web

- [x] 3.1 Add Competitions navigation, listing, roster creation, competition detail, and game setup. Verify that a registered player can select a roster, create a game, and see it in competition detail at a phone viewport.
- [x] 3.2 Add the scoreboard, organizer point controls, refresh, and closure confirmation. Verify the player view, pending and retry feedback, and the tied, won, and abandoned states.

- [x] 3.3 Add the Rematch button to the finished scoreboard. Verify a registered player can open the new game at 0–0 at a phone viewport and that the button is absent during play and after competition closure.

## 4. Android phone

- [x] 4.1 Add the competition API calls and Compose navigation, roster selection, competition detail, and game setup. Verify on an Android emulator that a registered player can create and reopen a competition and add a game.
- [x] 4.2 Add the Compose scoreboard, organizer actions, refresh, and closure confirmation. Verify that navigation and refresh show the saved score and that retrying an ambiguous point response uses the original action identifier.

## 5. Cross-client verification

- [x] 5.1 Create a competition and game on web, then score the game to a win on Android. Add a second game, give it a partial score, and end the competition from web. Refresh both clients and verify that they agree on the winner, abandoned game and partial score, and ended competition state.
