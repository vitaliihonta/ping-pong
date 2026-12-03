CREATE TABLE players (
  id TEXT NOT NULL PRIMARY KEY CHECK (
    length(id) = 36 AND id = lower(id)
    AND substr(id, 9, 1) = '-' AND substr(id, 14, 1) = '-'
    AND substr(id, 19, 1) = '-' AND substr(id, 24, 1) = '-'
    AND substr(id, 15, 1) = '4' AND substr(id, 20, 1) GLOB '[89ab]'
    AND length(replace(id, '-', '')) = 32
    AND replace(id, '-', '') NOT GLOB '*[^0-9a-f]*'
  ),
  email TEXT NOT NULL UNIQUE CHECK (email <> '' AND email = lower(trim(email))),
  display_name TEXT NOT NULL CHECK (trim(display_name) <> ''),
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE games (
  id TEXT NOT NULL PRIMARY KEY,
  creator_player_id TEXT NOT NULL REFERENCES players (id),
  opponent_player_id TEXT NOT NULL REFERENCES players (id),
  started_at TEXT NOT NULL,
  closed_at TEXT,
  creator_score INTEGER CHECK (creator_score >= 0),
  opponent_score INTEGER CHECK (opponent_score >= 0),
  CHECK (creator_player_id <> opponent_player_id),
  CHECK (
    (closed_at IS NULL AND creator_score IS NULL AND opponent_score IS NULL)
    OR
    (closed_at IS NOT NULL AND creator_score IS NOT NULL AND opponent_score IS NOT NULL)
  )
) STRICT;
