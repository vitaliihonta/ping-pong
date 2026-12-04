## ADDED Requirements

### Requirement: Suggest accepted friends for a new roster

The web and Android phone creation forms SHALL present registered accepted friends of the organizer as checked suggestions when relationship data is available. The forms SHALL allow each suggestion to be deselected and every registered player to be selected manually. Only checked players SHALL be submitted as roster members.

#### Scenario: An organizer has accepted and pending relationships

- **WHEN** an organizer opens the creation form with an accepted friend and a pending request
- **THEN** the accepted friend is checked in the suggestions while the pending player remains available for manual selection

#### Scenario: Organizer removes a suggested friend

- **WHEN** the organizer unchecks a suggested friend and creates the competition with an otherwise valid roster
- **THEN** the submitted roster omits that friend

#### Scenario: Relationship data is unavailable

- **WHEN** the organizer opens a form that cannot retrieve relationships
- **THEN** the registered player list remains usable to create a competition manually
