# player-registration Specification

## Purpose

Let approved friends establish a player profile and find each other across the mobile-friendly web app and native Android app.

## Requirements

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

### Requirement: Shared player directory

The web app and native Android app SHALL let every signed-in, registered player browse all registered players. Directory data SHALL expose player identifiers and display names while keeping contact details private.

#### Scenario: Both testers appear across clients

- **WHEN** both testers have registered and either opens or refreshes the directory on the web app or native Android app
- **THEN** the directory shows both display names without exposing email addresses or phone numbers

### Requirement: Mobile web registration

The web app SHALL support completing sign-in and registration and browsing the player directory in Safari on iPhone.

#### Scenario: Tester registers in Safari

- **WHEN** an approved tester opens the web app in Safari on iPhone and completes registration
- **THEN** the tester can open the directory using the mobile layout

### Requirement: Manage a persistent player avatar

Registered players SHALL be able to upload, replace, and remove their own profile photo on web and Android phone. A successful change SHALL persist across app sessions and be visible on both clients.

#### Scenario: Player uploads or replaces a photo

- **WHEN** a registered player saves a supported photo for their own profile
- **THEN** the current photo appears on subsequent reads from either client

#### Scenario: Replacement fails

- **WHEN** a photo is invalid or the replacement cannot be saved
- **THEN** the app reports the failure and the prior avatar remains available

#### Scenario: Player removes a photo

- **WHEN** the owner removes the current photo
- **THEN** subsequent reads show the default avatar

### Requirement: Display avatars to registered players

The web and Android phone apps SHALL display avatars in the player directory, competition roster, and scoreboard. Avatar photos SHALL fill the circular frame with a centered crop. The system SHALL restrict photo reads to registered players and photo changes to the profile owner.

#### Scenario: Photo is absent or unavailable

- **WHEN** a profile has no avatar or its image fails to load
- **THEN** the app displays the player's initials

#### Scenario: Caller lacks access

- **WHEN** an unregistered caller requests a photo or a registered player attempts to change another player's avatar
- **THEN** the system denies the operation

#### Scenario: Avatar source is a portrait or landscape image

- **WHEN** the app displays an avatar from a non-square image
- **THEN** the photo fills the circular frame with the center of the image at the center of the circle
