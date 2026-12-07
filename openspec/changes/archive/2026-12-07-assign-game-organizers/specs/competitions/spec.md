## MODIFIED Requirements

### Requirement: Add a game to an open competition

A roster member SHALL be able to start their own game in an open competition by selecting a distinct roster opponent and a point target of 11 or 21. The authenticated starter SHALL be the game organizer. Each game SHALL begin at zero points for both players and have its own score and outcome. After creation succeeds, the web and Android phone apps SHALL open the new game's scoreboard.

#### Scenario: A roster member starts their own game

- **WHEN** a roster member selects themselves and an eligible opponent and a valid target in an open competition
- **THEN** the backend adds the game without changing other games in the competition

#### Scenario: A registered player creates a game for two others

- **WHEN** a signed-in player submits a game for two other roster members
- **THEN** the backend rejects the request and creates no game or invitation

#### Scenario: Game setup is invalid

- **WHEN** a caller is absent from the pairing or supplies a duplicate player, a player outside the roster, or a target other than 11 or 21
- **THEN** the backend rejects the request without creating a game

#### Scenario: Creation succeeds from competition detail

- **WHEN** a player creates a game in either app
- **THEN** the app opens that game's scoreboard at 0–0

### Requirement: Start a rematch

Only the game organizer SHALL be able to start a rematch from their finished game in an open competition, provided they are one of its players. The backend SHALL create a new game in the same competition with the same players and point target, with both scores at zero. The web and Android phone apps SHALL offer Rematch only to the organizer on eligible scoreboards and open the new scoreboard on success.

#### Scenario: Start a rematch from a finished game

- **WHEN** the game organizer who played selects Rematch from a finished game in an open competition
- **THEN** the backend creates a new game with the original players and point target, records the same organizer for the rematch, preserves the finished result, and the client opens the new scoreboard at 0–0

#### Scenario: A different player views or requests a rematch

- **WHEN** the opponent or a separate competition organizer views an eligible scoreboard or sends a rematch request directly
- **THEN** the app hides Rematch and the backend denies the request without creating a game

#### Scenario: The source game or competition is ineligible

- **WHEN** the organizer requests a rematch for a game outside the competition, a game that has no winner, or a game in an ended competition
- **THEN** the backend rejects the request without creating a game

### Requirement: Record one point

Only the game organizer SHALL be able to award one point to a participating player in an in-progress game in an open competition. The backend SHALL record the increment and resulting game state atomically and apply a retried scoring action at most once.

#### Scenario: Organizer awards a point

- **WHEN** the organizer awards one point to a participating player in an in-progress game
- **THEN** the backend increments only that player's score by one and returns the saved game state

#### Scenario: Scoring action is retried

- **WHEN** a successful scoring action is resubmitted with the same action identifier and payload
- **THEN** the backend recognizes the existing action without awarding another point

#### Scenario: Scoring is rejected

- **WHEN** a caller other than the organizer attempts to score, a point is addressed to someone outside the game, or a new point is submitted for a terminal game
- **THEN** the backend rejects the request and preserves the score

### Requirement: Set up a game from the competition roster

The web and Android phone apps SHALL show Add a game above the roster to roster members in open competitions. With exactly two roster members the apps SHALL show the pairing and allow starting a game after choosing a point target. With more than two roster members the apps SHALL fix the signed-in member as one player and require choosing one other roster member.

#### Scenario: Start a game with exactly two roster members

- **WHEN** a roster member opens an open competition with exactly two roster members
- **THEN** the app shows that pair above the roster and starts its game without asking the caller to choose either player

#### Scenario: Start a game with more than two roster members

- **WHEN** a roster member opens an open competition with more than two members
- **THEN** the app shows the signed-in member and requires selection of an eligible opponent before starting a game
