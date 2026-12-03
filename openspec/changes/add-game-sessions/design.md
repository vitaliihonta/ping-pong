# Design

## Context

The web and Android phone apps share a NestJS API. Standalone games associate their creator with an opponent and store the final score on closure. Competition games need a creator who can be outside the game, live scores, and an organizer who can close the whole competition. The [capability spec](specs/competitions/spec.md) defines those behaviors.

NestJS compiles queries with Kysely and sends them to a private Worker entrypoint through the container's outbound HTTP intercept. The Worker binds query parameters and executes each request against D1. The existing gateway executes one statement per request.

## Goals / Non-Goals

Use the shared API as the authority for permissions, scores, and outcomes. Make the courtside controls easy to operate on a phone and preserve the score when play stops early. The initial clients use server reads on navigation and refresh. Score correction, offline scoring, push updates, and Wear OS are outside this design.

## Decisions

### Model competition records alongside standalone games

Add competition, roster membership, competition game, and accepted point action records in a forward D1 migration. A competition stores its organizer, lifecycle timestamps, and type. The backend assigns `free-form` at creation and returns it in competition responses. The database constrains the type to that value. Future formats can extend the type and define their own game setup rules. A competition game stores its creator, two roster members, target, two scores, terminal status, and winning player when applicable. Foreign keys and database constraints protect roster membership, distinct participants, supported targets, and consistent terminal results. Public player summaries expose IDs and display names.

The existing standalone game table couples the creator to one of the two playing positions and requires both scores to be present only on closure. Dedicated competition game records support the new lifecycle and let existing game reads and writes continue through their existing API.

### Keep mutations atomic at the database boundary

NestJS resolves and authorizes registered callers. Guard database writes with the applicable open-competition and in-progress-game predicates, plus the organizer identity for scoring and closure. Creating a competition and its roster is also one atomic write.

Use database transactions through a tightly scoped batch operation on the existing private Worker gateway when a mutation spans multiple statements. Keep statements parameterized and preserve the existing single-query operation. Each point action has a client-generated identifier unique within its game. Record the action, apply its increment, and derive the new game status and winner in one transaction. Replays with the same player return the authoritative saved game state without an increment. Reuse of the same identifier with another player produces a conflict.

End-competition updates the competition and abandons its in-progress games in one transaction. If a point commits first, closure uses the resulting scores and preserves any winner. If closure commits first, a new point or game creation fails its state guard. A repeated close returns the ended competition with its original end time. Independent requests for the individual writes would leave a window for partial results.

### Share one competition API contract

| HTTP operation                                                | Contract                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `GET /api/competitions`                                       | List open and ended competitions with roster and organizer summaries.                         |
| `POST /api/competitions`                                      | Accept roster player IDs and return the new competition. The caller becomes organizer.        |
| `GET /api/competitions/:competitionId`                        | Return the competition with its games, scores, states, and winners.                           |
| `POST /api/competitions/:competitionId/games`                 | Accept two roster player IDs and a target. Return the new game with both scores at zero.      |
| `POST /api/competitions/:competitionId/games/:gameId/points`  | Accept a game participant ID and a point action ID. Return the authoritative game state.      |
| `POST /api/competitions/:competitionId/games/:gameId/rematch` | Create a game using the finished game's saved players and target. Return the new game at 0–0. |
| `POST /api/competitions/:competitionId/end`                   | Return the ended competition and its saved game results.                                      |

Rematches use the existing game insert with an open-competition guard. NestJS reads the finished source game to obtain the players and target, and attributes the rematch to the caller. The source result is already final, and the insert rejects a competition that closes after the read.

Use the API's existing authentication and validation conventions. Return validation errors for malformed requests, permission errors for unauthorized operations, a missing-resource response for unknown IDs or a game outside the requested competition, and a conflict for a mutation blocked by lifecycle state or mismatched action ID reuse.

### Put scorekeeping on a dedicated screen

In `apps/web`, add Competitions to navigation and use React Router and TanStack Query for the competition list, detail, and scoreboard. In `apps/android/mobile`, add the equivalent Compose screens and use the existing native API client and model. Both clients use the registered player directory for the roster picker, then offer those players in game setup.

On web and Android, offer Rematch on the scoreboard for a finished game in an open competition. Navigate directly to the new scoreboard after creation.

Keep the score and status prominent and show a labeled +1 control for each player when the organizer can score. While a point is pending, keep the saved score visible and prevent another scoring tap on that screen. Retry an ambiguous point response with the same action ID. After a conflict, refresh the competition and display its current state. On the competition detail screen, confirm closure and explain what will happen to unfinished games before sending the request.

## Risks / Trade-offs

- A timeout can hide a committed point. Retain the action identifier for retry and render the server's returned score.
- Other players may see an older score between reads. Load fresh data when opening the competition and offer refresh on both clients.
- Overlapping score, create, and close requests can invalidate earlier reads. Enforce lifecycle guards on the writes and test the resulting states through the private D1 path.

## Migration Plan

Add and verify the versioned migration in `deploy/migrations` against isolated D1 with representative standalone games. Deploy the migration before exposing the new API, then release the web and Android phone clients. To roll back the rollout, disable access to the new screens and revert the affected application deploy while preserving competition records in D1.
