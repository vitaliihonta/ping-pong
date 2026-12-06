-- Apply at the game event history cutover with the Worker stopped.
DELETE FROM game_invitations;

DELETE FROM competition_point_actions;

DELETE FROM competition_games;

DELETE FROM competition_roster;

DELETE FROM competitions;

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
