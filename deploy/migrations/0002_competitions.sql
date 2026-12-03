CREATE TABLE competitions (
  id TEXT NOT NULL PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'free-form' CHECK (type = 'free-form'),
  organizer_id TEXT NOT NULL REFERENCES players (id),
  created_at TEXT NOT NULL,
  ended_at TEXT
) STRICT;

CREATE TABLE competition_roster (
  competition_id TEXT NOT NULL REFERENCES competitions (id),
  player_id TEXT NOT NULL REFERENCES players (id),
  PRIMARY KEY (competition_id, player_id)
) STRICT;

CREATE TABLE competition_games (
  id TEXT NOT NULL PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES competitions (id),
  creator_id TEXT NOT NULL REFERENCES players (id),
  first_player_id TEXT NOT NULL,
  second_player_id TEXT NOT NULL,
  target INTEGER NOT NULL CHECK (target IN (11, 21)),
  created_at TEXT NOT NULL,
  first_score INTEGER NOT NULL DEFAULT 0 CHECK (first_score >= 0),
  second_score INTEGER NOT NULL DEFAULT 0 CHECK (second_score >= 0),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'finished', 'abandoned')),
  winner_id TEXT,
  FOREIGN KEY (competition_id, first_player_id) REFERENCES competition_roster (competition_id, player_id),
  FOREIGN KEY (competition_id, second_player_id) REFERENCES competition_roster (competition_id, player_id),
  CHECK (first_player_id <> second_player_id),
  CHECK (
    (status IN ('in_progress', 'abandoned') AND winner_id IS NULL
      AND (max(first_score, second_score) < target OR abs(first_score - second_score) < 2))
    OR (status = 'finished' AND winner_id IS NOT NULL AND (
      (winner_id = first_player_id AND first_score >= target AND first_score - second_score >= 2)
      OR (winner_id = second_player_id AND second_score >= target AND second_score - first_score >= 2)
    ))
  )
) STRICT;

CREATE INDEX competition_games_by_competition ON competition_games (competition_id, created_at, id);

CREATE TABLE competition_point_actions (
  game_id TEXT NOT NULL REFERENCES competition_games (id),
  action_id TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players (id),
  PRIMARY KEY (game_id, action_id)
) STRICT;
