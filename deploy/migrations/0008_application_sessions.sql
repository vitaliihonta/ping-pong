CREATE TABLE application_sessions (
  id TEXT NOT NULL PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players (id),
  refresh_digest TEXT NOT NULL UNIQUE,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > issued_at),
  revoked_at INTEGER CHECK (revoked_at >= issued_at)
) STRICT;

CREATE TABLE application_session_consumed_tokens (
  session_id TEXT NOT NULL REFERENCES application_sessions (id) ON DELETE CASCADE,
  refresh_digest TEXT NOT NULL,
  PRIMARY KEY (session_id, refresh_digest)
) STRICT;

CREATE TRIGGER application_session_record_consumed_token
AFTER UPDATE OF refresh_digest ON application_sessions
WHEN OLD.refresh_digest <> NEW.refresh_digest
BEGIN
  INSERT INTO application_session_consumed_tokens (session_id, refresh_digest)
  VALUES (OLD.id, OLD.refresh_digest);
END;
