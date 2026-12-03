ALTER TABLE competition_games ADD COLUMN ended_at TEXT;
ALTER TABLE players ADD COLUMN avatar_key TEXT;

UPDATE competition_games
SET ended_at = (
  SELECT ended_at FROM competitions WHERE id = competition_games.competition_id
)
WHERE status = 'abandoned';

CREATE TABLE avatar_cleanup (
  object_key TEXT PRIMARY KEY,
  eligible_at TEXT NOT NULL
) STRICT;

CREATE TRIGGER queue_replaced_avatar
AFTER UPDATE OF avatar_key ON players
WHEN OLD.avatar_key IS NOT NULL AND OLD.avatar_key IS NOT NEW.avatar_key
BEGIN
  INSERT OR REPLACE INTO avatar_cleanup (object_key, eligible_at)
  VALUES (OLD.avatar_key, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
