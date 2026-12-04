## ADDED Requirements

### Requirement: Receive live updates while viewing a competition

The web and Android phone apps SHALL refresh saved competition and game state automatically while a registered player views an open competition or its scoreboard in the foreground. Covered changes SHALL include starting a game or rematch, scoring, finishing or abandoning a game, and ending the competition. The apps SHALL preserve the viewer's selected scoreboard and apply only authorized, saved state.

#### Scenario: Another device saves a point or terminal result

- **WHEN** an organizer awards a point, finishes or abandons a game, or ends the competition while another signed-in device is viewing it
- **THEN** the observing web or Android phone view shows the saved score and outcome without requiring a manual refresh

#### Scenario: Another device creates a game or rematch

- **WHEN** a new game or rematch is saved and another signed-in player is viewing the competition detail
- **THEN** the new game appears in the list and the saved results remain visible
- **AND** a viewer on another game's scoreboard stays on that scoreboard

#### Scenario: Access is denied

- **WHEN** an anonymous, unregistered, or no longer authorized caller tries to establish or renew a live connection
- **THEN** the service rejects the connection and reveals no competition events

### Requirement: Reconcile competition state after missed updates

The web and Android phone apps SHALL reconcile the selected competition with the saved snapshot on connect, reconnect and foreground resume. They SHALL continue foreground refresh when live notifications are unavailable and preserve the last confirmed state while reconnecting. Older, duplicate, or unrelated notifications SHALL never roll back an accepted score or change the viewing target.

#### Scenario: A notification is unavailable or missed

- **WHEN** a game changes while a client is disconnected, backgrounded, or misses a notification while connected
- **THEN** on resume or foreground reconciliation the client shows the latest saved state without replaying point mutations

#### Scenario: Duplicate or unordered notifications arrive

- **WHEN** a client receives repeated notifications or an older notification after observing a newer saved state
- **THEN** the client preserves or advances its saved state without changing the saved score or showing a second result transition

#### Scenario: A saved mutation cannot notify observers immediately

- **WHEN** notification delivery fails after the database accepts a valid mutation
- **THEN** the mutation still succeeds for its caller and observers catch up through the existing read path
