## Purpose

Record shared two-player games and their final results across mobile web and native Android.

## ADDED Requirements

### Requirement: Start a two-player game

The system SHALL let a signed-in, registered player start an open game with themselves and exactly one distinct registered player they select. It SHALL record the creator and start time.

#### Scenario: Start with another registered player

- **WHEN** a registered player selects another registered player and starts a game
- **THEN** the system saves an open game with both player profiles and no final score

#### Scenario: Opponent is invalid

- **WHEN** the creator selects themselves, supplies an unknown player, or omits the opponent
- **THEN** the system rejects the request without creating a game

### Requirement: Browse shared games

The web app and native Android app SHALL let every signed-in, registered player browse all open and closed games and see both participants, game status, and recorded scores for closed games.

#### Scenario: A player outside the game views it

- **WHEN** a registered player who did not participate opens or refreshes the game list or details
- **THEN** they can see the same game state and result as the participants

### Requirement: Close a game with a final score

Only the creator SHALL be able to close an open game. Closing SHALL atomically record the closing time and one manually entered nonnegative whole-number score for each participant. A closed result SHALL remain unchanged by further close requests.

#### Scenario: Creator records the final result

- **WHEN** the creator submits a valid final score for both participants of an open game
- **THEN** the system stores each score against its participant and shows the closed game and result on subsequent reads

#### Scenario: Final score is invalid or incomplete

- **WHEN** the creator omits a score or submits an invalid score
- **THEN** the system rejects the request and leaves the game open with no final result

#### Scenario: Another player attempts to close

- **WHEN** a registered player other than the creator attempts to close an open game
- **THEN** the system denies the operation and leaves the game open

#### Scenario: Closure is submitted again

- **WHEN** another close request arrives after a game is closed
- **THEN** its original scores and closing time are preserved
