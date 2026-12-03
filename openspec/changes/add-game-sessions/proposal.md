# Proposal

## Why

Players need a shared place to track a series of games and see the score as each game progresses. The organizer needs to record points and close the competition while preserving the record of any unfinished games.

## What Changes

- Add free-form competitions with at least two registered players and support multiple two-player games per competition. A competition type leaves room for future structured formats.
- Let registered players add games to open competitions and choose a target of 11 or 21 points for each game.
- Let registered players start rematches from finished games in open competitions.
- Give organizers point-by-point scoring and an explicit end-competition action. The backend decides when scores are tied and when a player wins by two.
- Preserve partial scores on abandoned games when the organizer ends a competition.

## Capabilities

### New Capabilities

- `competitions` covers competition rosters, game creation, organizer scoring, and competition closure.

### Modified Capabilities

## Impact

Responsive web and native Android phone gain competition browsing, game setup, scoring, and history. The shared NestJS API and D1 persistence support competitions and their games alongside standalone games. Wear OS is outside this change's scope.
