# Player Registration Spec Delta

## ADDED Requirements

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

The web and Android phone apps SHALL display avatars in the player directory, competition roster, and scoreboard. The system SHALL restrict photo reads to registered players and photo changes to the profile owner.

#### Scenario: Photo is absent or unavailable

- **WHEN** a profile has no avatar or its image fails to load
- **THEN** the app displays the player's initials

#### Scenario: Caller lacks access

- **WHEN** an unregistered caller requests a photo or a registered player attempts to change another player's avatar
- **THEN** the system denies the operation
