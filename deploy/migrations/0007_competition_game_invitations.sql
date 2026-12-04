ALTER TABLE competition_games ADD COLUMN rematch_of_id TEXT REFERENCES competition_games(id);

ALTER TABLE competition_games ADD COLUMN created_revision INTEGER CHECK (
  (rematch_of_id IS NULL AND created_revision IS NULL)
  OR (rematch_of_id IS NOT NULL AND created_revision IS NOT NULL AND created_revision > 0)
);

CREATE TABLE game_invitations (
  id TEXT PRIMARY KEY NOT NULL,
  game_id TEXT NOT NULL REFERENCES competition_games(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES players(id),
  created_at TEXT NOT NULL,
  acknowledged_at TEXT,
  UNIQUE (game_id, recipient_id)
);

CREATE INDEX game_invitations_pending_by_recipient
ON game_invitations (recipient_id, created_at, id) WHERE acknowledged_at IS NULL;
