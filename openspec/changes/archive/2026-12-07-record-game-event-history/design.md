# Design

## Context

Competition snapshots and revisions already drive the clients. The D1 point action table deduplicates awards but provides neither explicit order nor event times.

## Goals / Non-Goals

Keep existing scoreboard reads fast. Analytics can replay history without a dashboard or achievement engine in this change.

## Decisions

Use the command and event tables below. Include stable event and command IDs, server timestamp, actor or causal event, event kind and typed payload. A winning award and its derived finish share a command. Keep competition_games as the current projection. Persist both sides of a rematch link and record competition-driven abandonment per affected game.

Use one ordered DAO batch via the existing NestJS private D1 transport for authorization, deduplication, expected target and sequence, projection, events and revision. Gate every dependent write on acceptance. Competition end, rematch creation and corrections must contend on the same saved game state. Emit existing live hints only after commit.

Add undo/redo mutations scoped by competition and game, accepting action ID, expected sequence and target ID. Return saved state with eligible target IDs, labels and history version. Check actor first, recognize previously accepted identical retries before checking the version, and reject reused IDs with different payloads. Competing writes return a conflict with a refresh path.

Undo removes the latest effective reversible command from the scoring projection, redo reapplies the most recently undone command, and a fresh action clears the redo branch. Keep correction and derived outcome events linked. Restore original terminal time on redo, clear it on reopen. Derive achievements from effective awards, with replay able to reproduce every intermediate revision.

## Correction API

The competition detail response includes a `history` object on games created by the signed-in player. It contains `version`, the latest event sequence, and `undo` and `redo`, each either `null` or an object with `targetId` and `label`. A closed competition or saved rematch makes both directions unavailable.

Send `actionId`, `expectedSequence` and `targetId` to `POST /api/competitions/:id/games/:gameId/undo` or `/redo`. A successful request returns the saved game and its current `history`. An identical retry also returns the current saved game without advancing the history or revision. Refresh competition detail after `STALE_GAME_HISTORY` or `GAME_HISTORY_LOCKED`.

## D1 schema

A command identifies one accepted action within a game. Events describe everything that action changed. A winning award inserts one command and two events in the same commit. Undo and redo reference the original reversible command in that game.

```sql
CREATE TABLE game_commands (
  game_id TEXT NOT NULL REFERENCES competition_games(id),
  command_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN (
    'create', 'award_point', 'abandon', 'end_competition', 'rematch', 'undo', 'redo'
  )),
  actor_id TEXT NOT NULL REFERENCES players(id),
  request_json TEXT NOT NULL CHECK (json_valid(request_json)),
  target_command_id TEXT,
  PRIMARY KEY (game_id, command_id),
  FOREIGN KEY (game_id, target_command_id) REFERENCES game_commands(game_id, command_id),
  CHECK ((kind IN ('undo', 'redo')) = (target_command_id IS NOT NULL)),
  CHECK (target_command_id IS NULL OR target_command_id <> command_id)
) STRICT;

CREATE TABLE game_events (
  game_id TEXT NOT NULL,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  event_id TEXT NOT NULL UNIQUE,
  command_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN (
    'created', 'point_awarded', 'finished', 'abandoned', 'reopened',
    'undone', 'redone', 'rematch_started'
  )),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  PRIMARY KEY (game_id, sequence),
  FOREIGN KEY (game_id, command_id) REFERENCES game_commands(game_id, command_id)
) STRICT;

CREATE INDEX game_events_by_command ON game_events(game_id, command_id, sequence);
```

NestJS stamps UTC time and assigns contiguous sequence numbers in the write batch. The primary key orders replay even when timestamps match. Validate event-specific payloads before insertion. Creation carries the two player IDs, organizer ID, target, initial score and optional source game ID. A point identifies its recipient. Terminal events include the outcome, reason and end time. A source rematch event identifies its child. A correction resolves its target through the command row. For operations spanning games, use the same operation ID as the command ID in each affected game. The existing competition_games row serves scoreboard reads.

## Migration plan

1. Start with the Cloudflare Worker already stopped by the operator. Capture the player and friendship rows for a retention check.
2. Run one versioned D1 migration. Clear the competition data in the following order, then create the tables and index above. The migration runner records completion so future deployments preserve newly played games.

```sql
DELETE FROM game_invitations;
DELETE FROM competition_point_actions;
DELETE FROM competition_games;
DELETE FROM competition_roster;
DELETE FROM competitions;
```

3. Verify that the five tables are empty, player and friendship rows match the pre-cutover records, and the database passes its foreign-key check. Resume service with the release that enforces participating starters and records all game mutations.
4. Verify creation and replay of a new game from 0–0. If migration or verification fails, keep the Worker stopped until the schema and event writer are consistent.

## Risks / Trade-offs

The reset permanently removes pre-cutover results. Rehearse on populated isolated D1, including a game linked to a rematch. After service resumes, any replacement writer must continue recording history from creation.
