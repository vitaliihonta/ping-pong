CREATE TABLE application_registration_grants (
  digest TEXT NOT NULL PRIMARY KEY,
  email TEXT NOT NULL CHECK (email <> '' AND email = lower(trim(email))),
  expires_at INTEGER NOT NULL
) STRICT;

CREATE INDEX application_registration_grants_by_expiry
ON application_registration_grants (expires_at);
