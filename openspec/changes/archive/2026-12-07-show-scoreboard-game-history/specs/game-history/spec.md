# Spec Delta

## ADDED Requirements

### Requirement: Show the selected game's rally history

Web and Android phone scoreboards SHALL show a point-by-point timeline below the overall score for active and completed games. Anyone who can view the scoreboard SHALL be able to read it. Each counted rally SHALL show the player who scored and the resulting score, in the order played.

#### Scenario: An active game receives a point

- **WHEN** a point is saved on any scoring device
- **THEN** the scoreboard updates its score and shows the new rally from the same saved game state

#### Scenario: A point is undone or redone

- **WHEN** the organizer corrects the score with undo or redo
- **THEN** the timeline reflects the new effective rally sequence and its last score agrees with the scoreboard

#### Scenario: Review completed games and rematches

- **WHEN** a player opens a finished or abandoned game or its separate rematch
- **THEN** the timeline belongs to the selected game and includes its counted rallies up to the saved score

#### Scenario: A game starts at zero

- **WHEN** a new game or rematch has no counted rallies
- **THEN** the scoreboard indicates that no points have been recorded for it

#### Scenario: History is loading or unavailable

- **WHEN** the client has a saved score but cannot yet retrieve the matching timeline
- **THEN** the scoreboard stays usable and identifies the timeline as loading or unavailable
- **AND** the app never presents a timeline from another game or another saved score as current
