# Competitions Spec Delta

## ADDED Requirements

### Requirement: Name a competition

A competition SHALL have a non-blank name. The API SHALL require a name on creation, trim surrounding whitespace, and return the stored name on list and detail reads. The web and Android phone apps SHALL collect the name during creation and display it in competition lists and details.

#### Scenario: Create a named competition

- **WHEN** a registered player submits a valid roster and the name " Friday Doubles "
- **THEN** the system stores "Friday Doubles" and shows it on web and Android phone

#### Scenario: Competition name is invalid

- **WHEN** the creation request omits the name or supplies a null, non-string, empty, or whitespace-only name
- **THEN** the backend rejects the request without creating a competition

### Requirement: Require competition membership for games

Every game SHALL belong to exactly one existing competition. The system SHALL expose game creation and rematches only within open competitions.

#### Scenario: Attempt to create a standalone game

- **WHEN** a client submits a game through the retired standalone API or references a nonexistent competition
- **THEN** the request fails and no game is created

#### Scenario: Browse games for a competition

- **WHEN** a registered player opens a competition on web or Android phone
- **THEN** the client displays the games belonging to that competition

### Requirement: Migrate existing competitions and games

The upgrade SHALL permanently delete all standalone games and their scores. It SHALL assign each existing unnamed competition the name "Competition " followed by its full competition ID and preserve its roster, games, scores, and status.

#### Scenario: Upgrade with both kinds of games

- **WHEN** existing data contains standalone games and open and ended competitions with games
- **THEN** standalone games and their scores are gone, and every existing competition can be read under its generated name with its original roster and game data
