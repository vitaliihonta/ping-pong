# Proposal

## Why

Players need a shared place to track a series of games and see the score as each game progresses. The organizer needs to record points and close the session while preserving the record of any unfinished games.

## What Changes

- Add sessions with at least two registered players and support multiple two-player games per session.
- Let registered players add games to open sessions and choose a target of 11 or 21 points for each game.
- Give organizers point-by-point scoring and an explicit end-session action. The backend decides when scores are tied and when a player wins by two.
- Preserve partial scores on abandoned games when the organizer ends a session.

## Capabilities

### New Capabilities

- `game-sessions` covers session rosters, game creation, organizer scoring, and session closure.

### Modified Capabilities

## Impact

Responsive web and native Android phone gain session browsing, game setup, scoring, and history. The shared NestJS API and D1 persistence support sessions and their games alongside standalone games. Wear OS is outside this change's scope.
