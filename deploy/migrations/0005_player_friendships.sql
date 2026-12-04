CREATE TABLE player_friendships (
  first_player_id TEXT NOT NULL REFERENCES players(id),
  second_player_id TEXT NOT NULL REFERENCES players(id),
  requester_id TEXT NOT NULL,
  accepted_at TEXT,
  PRIMARY KEY (first_player_id, second_player_id),
  CHECK (first_player_id < second_player_id),
  CHECK (requester_id IN (first_player_id, second_player_id))
) STRICT;

CREATE INDEX player_friendships_by_second_player
  ON player_friendships (second_player_id);
