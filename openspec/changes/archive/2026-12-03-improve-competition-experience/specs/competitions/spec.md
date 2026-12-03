# Competitions Spec Delta

## MODIFIED Requirements

### Requirement: Add a game to an open competition

Any registered player SHALL be able to add a game to an open competition by selecting two distinct players from the competition roster and a point target of 11 or 21. Each game SHALL begin at zero points for both players and have its own score and outcome. After creation succeeds, the web and Android phone apps SHALL open the new game's scoreboard.

#### Scenario: A registered player creates a game for two others

- **WHEN** a registered player selects two eligible players and a valid target in an open competition
- **THEN** the backend adds the game without changing other games in the competition

#### Scenario: Game setup is invalid

- **WHEN** a caller supplies a duplicate player, a player outside the roster, or a target other than 11 or 21
- **THEN** the backend rejects the request without creating a game

#### Scenario: Creation succeeds from competition detail

- **WHEN** a player creates a game in either app
- **THEN** the app opens that game's scoreboard at 0–0

## ADDED Requirements

### Requirement: Display persistent game elapsed time

The web and Android phone scoreboards SHALL display wall-clock elapsed time from server-recorded game creation and freeze it at the recorded finish or abandonment time.

#### Scenario: Reopen a running game

- **WHEN** a player reloads a running game or opens it on another client
- **THEN** the timer resumes from the original creation time

#### Scenario: Game reaches a terminal state

- **WHEN** the winning point is saved, the game is abandoned, or its competition ends while it is active
- **THEN** its timer freezes at that transition and remains stable after reload

#### Scenario: A rematch starts

- **WHEN** a player starts a rematch
- **THEN** the new game starts a new timer and the previous result keeps its original elapsed time

#### Scenario: Historical duration is unavailable

- **WHEN** a player opens an older finished game with no recorded finish time
- **THEN** its score and result remain visible and duration is shown as unavailable

### Requirement: Abandon a single game

The competition organizer SHALL be able to confirm abandonment of an in-progress game from its web or Android phone scoreboard. The system SHALL preserve its score, record its end time, leave it without a winner, and leave the competition and other games running.

#### Scenario: Organizer abandons one of several live games

- **WHEN** the organizer confirms abandonment of an in-progress game in an open competition
- **THEN** that game shows Abandoned with its saved score and elapsed time and other games remain playable

#### Scenario: Abandonment conflicts with scoring

- **WHEN** a winning point and an abandonment request race
- **THEN** the first terminal transition wins and subsequent requests preserve that result and end time

#### Scenario: Unauthorized caller attempts abandonment

- **WHEN** a registered player who is not the organizer requests abandonment
- **THEN** the request is denied and the game remains unchanged

### Requirement: Present scoreboard results consistently

The web and Android phone scoreboard SHALL emphasize player names, scores, and elapsed time and display game status as a text label with a distinct color. The finished scoreboard SHALL dim the runner-up and show a static spark halo around the winning score.

#### Scenario: Game is won while the scoreboard is open

- **WHEN** either app displays a transition from active play to finished
- **THEN** the winning counter plays a celebration before settling into its static halo and the runner-up stays readable
- **AND** with reduced motion enabled the scoreboard shows the static treatment immediately

#### Scenario: Player opens a completed scoreboard

- **WHEN** a player opens a finished or abandoned game
- **THEN** a finished game shows its static winner treatment and an abandoned game shows no winner treatment
