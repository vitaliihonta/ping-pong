## ADDED Requirements

### Requirement: Set up a game from the competition roster

The web and Android phone apps SHALL place Add a game above the roster in open competitions. With exactly two roster members the apps SHALL show the pairing and allow starting a game after choosing a point target. With more than two roster members the apps SHALL require choosing two distinct players.

#### Scenario: Start a game with exactly two roster members

- **WHEN** a registered player opens an open competition with exactly two roster members
- **THEN** the app shows that pair above the roster and starts its game without asking the caller to choose either player

#### Scenario: Start a game with more than two roster members

- **WHEN** a registered player opens an open competition with more than two members
- **THEN** the app shows both player pickers above the roster and requires a distinct eligible pair before starting a game
