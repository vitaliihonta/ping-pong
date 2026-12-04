ALTER TABLE competitions ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0);

CREATE TRIGGER competition_game_insert_revision
AFTER INSERT ON competition_games
BEGIN
  UPDATE competitions SET revision = revision + 1 WHERE id = NEW.competition_id;
END;

CREATE TRIGGER competition_game_update_revision
AFTER UPDATE ON competition_games
WHEN OLD.first_score IS NOT NEW.first_score
  OR OLD.second_score IS NOT NEW.second_score
  OR OLD.status IS NOT NEW.status
  OR OLD.winner_id IS NOT NEW.winner_id
  OR OLD.ended_at IS NOT NEW.ended_at
BEGIN
  UPDATE competitions SET revision = revision + 1 WHERE id = NEW.competition_id;
END;

CREATE TRIGGER competition_end_revision
AFTER UPDATE OF ended_at ON competitions
WHEN OLD.ended_at IS NOT NEW.ended_at
BEGIN
  UPDATE competitions SET revision = revision + 1 WHERE id = NEW.id;
END;
