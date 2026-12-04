CREATE TABLE application_session_recoveries (
  session_id TEXT NOT NULL PRIMARY KEY REFERENCES application_sessions (id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL,
  previous_digest TEXT NOT NULL,
  successor_digest TEXT NOT NULL,
  encrypted_successor TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE INDEX application_session_recoveries_by_expiry ON application_session_recoveries (expires_at);
