## ADDED Requirements

### Requirement: Correct a game from web or phone

Web and Android phone scoreboards SHALL offer the game organizer labeled Undo and Redo actions reflecting the server’s eligible target. Both clients SHALL reconcile score, winner, timer, reminders and controls from the saved game revision.

#### Scenario: Correct across devices

- **WHEN** the organizer awards a point on one device and opens the same game on another
- **THEN** the second device offers Undo for the named player and both show the corrected score after saving

#### Scenario: Unavailable correction

- **WHEN** a viewer lacks authority or the game is locked
- **THEN** the viewer cannot invoke a correction and a locked result remains visible

#### Scenario: A newer action wins

- **WHEN** a stale correction conflicts with another device
- **THEN** the client refreshes the scoreboard and requires a fresh choice against the new target

#### Scenario: Unexpected disconnect

- **WHEN** a correction response is lost
- **THEN** the client reconciles or retries the same action once per identity and never targets a different event automatically
