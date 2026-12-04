## MODIFIED Requirements

### Requirement: Start a rematch

Only the competition organizer SHALL be able to start a rematch from a finished game in an open competition. The backend SHALL create a new game in the same competition with the same players and point target, with both scores at zero. The web and Android phone apps SHALL offer Rematch only to the organizer on eligible scoreboards and open the new scoreboard on success.

#### Scenario: Start a rematch from a finished game

- **WHEN** the competition organizer selects Rematch from a finished game in an open competition
- **THEN** the backend creates a new game with the original players and point target, preserves the finished result, and the client opens the new scoreboard at 0–0

#### Scenario: A different player views or requests a rematch

- **WHEN** another registered player views an eligible scoreboard or sends a rematch request directly
- **THEN** the app hides Rematch and the backend denies the request without creating a game

#### Scenario: The source game or competition is ineligible

- **WHEN** the organizer requests a rematch for a game outside the competition, a game that has no winner, or a game in an ended competition
- **THEN** the backend rejects the request without creating a game
