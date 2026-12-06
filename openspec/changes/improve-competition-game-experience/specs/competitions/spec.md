## MODIFIED Requirements

### Requirement: Guide competition creation

The web and Android phone competition creation forms SHALL include the signed-in organizer in the roster automatically and list other registered players in the roster picker. With at least two competitors in the roster, the form SHALL show one button with a suggestion combining the matchup or roster summary and the local date. Applying it SHALL fill an editable name field.

#### Scenario: Create a competition with one opponent

- **WHEN** a signed-in player selects one other eligible player and submits a valid name
- **THEN** the competition opens with both players in the roster and retains the signed-in player as organizer

#### Scenario: Select a name suggestion

- **WHEN** the organizer applies the combined suggestion and edits it
- **THEN** the form uses the edited name when submitted

#### Scenario: Change the roster before applying the suggestion

- **WHEN** the organizer changes the selected roster
- **THEN** the button shows the two-player matchup and date or the larger roster summary and date as applicable, and it disappears below two players
- **AND** the app keeps the existing name field value until the organizer applies the suggestion

#### Scenario: Return from the newly created competition

- **WHEN** creation succeeds on either client
- **THEN** the client opens the saved competition and provides a compact Back to competitions control with an accessible label

### Requirement: Receive live updates while viewing a competition

The web and Android phone apps SHALL refresh saved competition and game state automatically while a registered player views an open competition or its scoreboard in the foreground. Covered changes SHALL include starting a game or rematch, scoring, finishing or abandoning a game, and ending the competition. A participant viewing the source scoreboard SHALL follow a newly saved rematch of that game. Other viewers SHALL keep their selection. The apps SHALL apply only authorized, saved state.

#### Scenario: Another device saves a point or terminal result

- **WHEN** an organizer awards a point, finishes or abandons a game, or ends the competition while another signed-in device is viewing it
- **THEN** the observing web or Android phone view shows the saved score and outcome without requiring a manual refresh

#### Scenario: Another device creates a game or rematch

- **WHEN** a new game or rematch is saved and another signed-in player is viewing the competition detail
- **THEN** the new game appears in the list and the saved results remain visible
- **AND** a viewer on another game's scoreboard stays on that scoreboard

#### Scenario: A participant follows a rematch

- **WHEN** the organizer starts a rematch while a participant is viewing the source scoreboard
- **THEN** the participant's client opens the scoreboard for the saved rematch, including after reconnecting if that scoreboard is still selected

#### Scenario: A spectator stays or a player opens history

- **WHEN** a spectator sees the source scoreboard during a rematch or a player opens it after the rematch is already visible in saved state
- **THEN** the client keeps the source scoreboard selected

#### Scenario: Access is denied

- **WHEN** an anonymous, unregistered, or no longer authorized caller tries to establish or renew a live connection
- **THEN** the service rejects the connection and reveals no competition events
