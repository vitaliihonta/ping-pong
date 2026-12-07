# Spec Delta

## ADDED Requirements

### Requirement: Resolve spoken aliases for the active game's players

For each new interpretation in preview or live scoring, the system SHALL provide Gemma with the two active players' IDs, current display names, and saved aliases. A scoring command that clearly identifies one player by a saved alias SHALL resolve to that player's ID. A bare alias or a command whose player reference fits both players SHALL leave the score and history unchanged.

#### Scenario: An alias identifies a player

- **WHEN** the organizer says “Point for V” and V is a saved alias that identifies just one of the two players
- **THEN** preview shows a point for that player's display name or live scoring awards one point under the existing scoring rules

#### Scenario: A shared name is ambiguous

- **WHEN** the spoken name matches both players through their display names, aliases, or one of each
- **THEN** the app reports an unclear command and preserves the score and history

#### Scenario: An alias changes during a game

- **WHEN** a player renames their profile or edits or removes a saved alias while voice scoring is armed
- **THEN** clips processed after the save use the updated profile without rearming

#### Scenario: A name belongs to someone outside the game

- **WHEN** a scoring command refers only to the alias of a player outside the active game
- **THEN** the system leaves the score and history unchanged
