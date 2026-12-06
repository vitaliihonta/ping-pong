## MODIFIED Requirements

### Requirement: Private sign-in

The system SHALL require Cloudflare-confirmed approval and verified identity to establish a new Ping Pong session. It SHALL require a registered profile and a valid Ping Pong session for player and game data. Removing Cloudflare approval SHALL prevent a new sign-in. Existing sessions SHALL continue to follow Ping Pong's expiry and revocation rules.

#### Scenario: Approved tester signs in

- **WHEN** an approved tester signs in on the web app or native Android app
- **THEN** the app opens registration if the account has no profile, or opens the app with its existing profile

#### Scenario: Access checks fail

- **WHEN** a caller without a valid application session or an approved account without a profile requests the directory or games
- **THEN** the system denies access to that data

#### Scenario: Cloudflare approval is removed during an application session

- **WHEN** a player loses Cloudflare approval after Ping Pong has established their session
- **THEN** the player cannot establish a new session through Cloudflare
- **AND** the existing session continues until Ping Pong expires or revokes it

### Requirement: Register one player profile

An approved, signed-in account SHALL be able to register one player profile with a nonblank display name and an email matching its Cloudflare-confirmed identity through the web or native Android app. The system SHALL assign a server-generated unique UUID, store the verified email privately, and enforce one profile per normalized email. The player's own profile SHALL include that email.

#### Scenario: Registration succeeds

- **WHEN** an approved tester submits a valid display name
- **THEN** the system saves the profile with the verified email, returns it to that player, and grants access to the directory and games

#### Scenario: Submitted email differs from sign-in

- **WHEN** an approved tester submits a different email from the verified sign-in email after normalization
- **THEN** the system rejects the request without creating a player profile

#### Scenario: Registration is repeated on another client

- **WHEN** the same account signs in on another client or repeats registration
- **THEN** the system returns the existing profile and creates no duplicate
