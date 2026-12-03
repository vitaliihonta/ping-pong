# competitions Specification

## Purpose

Let registered players organize competitions, play multiple games, and see scores and results on the web and Android phone apps.

## Requirements

### Requirement: Create and browse competitions

A registered player SHALL be able to create an open competition with at least two distinct registered players. The competition creator SHALL be its organizer. The backend SHALL assign new competitions the type `free-form`, the sole supported type, and include it on competition reads. Registered players SHALL be able to browse open and ended competitions and view their rosters, games, and saved scores on the web and Android phone apps.

#### Scenario: Open a competition for a group

- **WHEN** a registered player creates a competition with three distinct registered players
- **THEN** the system saves the roster, organizer, and `free-form` type and makes the open competition visible on both clients

#### Scenario: Roster is invalid

- **WHEN** a request contains fewer than two distinct registered players or includes duplicate or unknown players
- **THEN** the backend rejects the request without creating a competition

#### Scenario: Caller has no registered profile

- **WHEN** an anonymous or unregistered caller requests competition data or tries to create a competition or game
- **THEN** the backend denies access

### Requirement: Add a game to an open competition

Any registered player SHALL be able to add a game to an open competition by selecting two distinct players from the competition roster and a point target of 11 or 21. Each game SHALL begin at zero points for both players and have its own score and outcome.

#### Scenario: A registered player creates a game for two others

- **WHEN** a registered player selects two eligible players and a valid target in an open competition
- **THEN** the backend adds the game without changing other games in the competition

#### Scenario: Game setup is invalid

- **WHEN** a caller supplies a duplicate player, a player outside the roster, or a target other than 11 or 21
- **THEN** the backend rejects the request without creating a game

### Requirement: Start a rematch

Any registered player SHALL be able to start a rematch from a finished game in an open competition. The backend SHALL create a new game in the same competition with the same players and point target, with both scores at zero. The web and Android phone apps SHALL offer a Rematch button on the finished game's scoreboard and open the new scoreboard on success.

#### Scenario: Start a rematch from a finished game

- **WHEN** a registered player selects Rematch from a finished game's scoreboard in an open competition
- **THEN** the backend creates a new game with the original players and point target, preserves the finished result, and the client opens the new scoreboard at 0–0

#### Scenario: The source game or competition is ineligible

- **WHEN** a caller requests a rematch for a game outside the competition, a game that has no winner, or a game in an ended competition
- **THEN** the backend rejects the request without creating a game

### Requirement: Record one point

Only the competition organizer SHALL be able to award one point to a participating player in an in-progress game in an open competition. The backend SHALL record the increment and resulting game state atomically and apply a retried scoring action at most once.

#### Scenario: Organizer awards a point

- **WHEN** the organizer awards one point to a participating player in an in-progress game
- **THEN** the backend increments only that player's score by one and returns the saved game state

#### Scenario: Scoring action is retried

- **WHEN** a successful scoring action is resubmitted with the same action identifier and payload
- **THEN** the backend recognizes the existing action without awarding another point

#### Scenario: Scoring is rejected

- **WHEN** a caller other than the organizer attempts to score, a point is addressed to someone outside the game, or a new point is submitted for a terminal game
- **THEN** the backend rejects the request and preserves the score

### Requirement: Determine ties and winners

The backend SHALL determine the outcome from recorded points. Equal scores after play begins SHALL be reported as tied while the game stays in progress. A game SHALL finish with a winner as soon as a player reaches or exceeds the game's target and leads by at least two points.

#### Scenario: Tied near the target

- **WHEN** a scoring action makes a game to 11 reach 10–10
- **THEN** both clients can display a tie and the organizer can continue scoring

#### Scenario: Target reached with a one-point lead

- **WHEN** a scoring action makes a game to 11 reach 11–10
- **THEN** the game remains in progress

#### Scenario: Two-point lead beyond the target

- **WHEN** a scoring action makes a game to 21 reach 22–20
- **THEN** the backend records the leader as the winner, finishes the game, and leaves the competition open

### Requirement: End a competition explicitly

Only the organizer SHALL be able to end an open competition. Ending SHALL atomically mark every in-progress game as abandoned, save its current score without a winner, and preserve finished results. Ended competitions SHALL accept no new games or scoring actions.

#### Scenario: Organizer ends a competition with unfinished games

- **WHEN** the organizer ends a competition containing finished and in-progress games
- **THEN** the competition ends, unfinished games show Abandoned with their saved scores, and finished games retain their results

#### Scenario: A different player attempts to end the competition

- **WHEN** a registered player other than the organizer attempts to end an open competition
- **THEN** the backend denies the operation and preserves the competition and game states

#### Scenario: A game is added after competition closure

- **WHEN** a registered player attempts to add a game to an ended competition
- **THEN** the backend rejects the request without creating a game
