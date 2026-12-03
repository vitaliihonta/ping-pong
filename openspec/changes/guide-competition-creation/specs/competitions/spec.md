## ADDED Requirements

### Requirement: Guide competition creation

The web and Android phone competition creation forms SHALL preselect the organizer while allowing them to be deselected. The form SHALL offer a local-date name suggestion and a roster-based suggestion when at least two competitors are selected. Applying either suggestion SHALL fill an editable name field.

#### Scenario: Organize a competition without playing

- **WHEN** a signed-in player opens the form, deselects themselves, selects two other eligible players, and submits a valid name
- **THEN** the competition opens with those players in the roster and retains the signed-in player as organizer

#### Scenario: Select a name suggestion

- **WHEN** the organizer applies a date or roster suggestion and edits it
- **THEN** the form uses the edited name when submitted

#### Scenario: Return from the newly created competition

- **WHEN** creation succeeds on either client
- **THEN** the client opens the saved competition and provides a compact Back to competitions control with an accessible label
