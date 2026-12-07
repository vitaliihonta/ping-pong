# Spec Delta

## ADDED Requirements

### Requirement: Show competition wins on the roster

The web and Android phone competition detail SHALL show each roster member's total game wins in that competition, including zero. Each saved finished game SHALL count once for its winner, including a finished rematch.

#### Scenario: View a roster with mixed game results

- **WHEN** a player opens a competition with a finished game, a finished rematch, an active game, and an abandoned game
- **THEN** each finished game contributes one win to its saved winner, active and abandoned games contribute zero, and players with no wins display zero
- **AND** the same totals appear when the competition is ended and reopened for viewing

#### Scenario: Undo or redo a winning point

- **WHEN** the organizer undoes a winning point and later redoes it
- **THEN** the roster removes and restores that game's win as the updated saved results arrive

#### Scenario: View another competition

- **WHEN** a roster member also won games in a different competition
- **THEN** those games are excluded from the displayed total
