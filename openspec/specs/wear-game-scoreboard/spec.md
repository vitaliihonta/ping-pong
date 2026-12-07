# wear-game-scoreboard Specification

## Purpose

Give paired players access to the exact phone-created game and its current score on their watches.

## Requirements

### Requirement: Discover and view a paired game

After a successful phone start, Wear OS SHALL offer the exact saved game on the starter’s paired watch. The opponent SHALL be able to open the game on their watch from the phone’s authorized invitation. A watch viewer SHALL see both names, scores and current result.

#### Scenario: Creator receives no invitation

- **WHEN** a phone creates a game or rematch
- **THEN** its paired watch offers View game for the saved IDs without requiring a self-invitation

#### Scenario: Opponent opens an invitation

- **WHEN** an invited player chooses View game on their paired watch
- **THEN** the watch opens that game and the existing Open on phone action remains available

#### Scenario: Reconnect or switch accounts

- **WHEN** a watch reconnects or its paired phone changes accounts
- **THEN** the watch obtains a fresh authorized snapshot before resuming interaction and clears another account’s game data

### Requirement: Operate the watch scoreboard

Wear OS SHALL offer the game organizer one +1 control per player and eligible Undo and Redo actions. It SHALL reconcile saved changes from every client and give other viewers read-only scores.

#### Scenario: Swipe between points and game actions

- **WHEN** either player opens a game on a round watch
- **THEN** the first page shows the organizer’s name and score in the left half, their opponent’s in the right half, and any available +1 controls
- **AND** swiping up opens the available management actions, game result and connection status on the second page, and swiping down returns to the points

#### Scenario: Award and correct

- **WHEN** the organizer taps either player’s half to add a point, swipes up and taps Undo
- **THEN** the saved score increases once, then returns to the previous score on watch, phone and web

#### Scenario: Phone unreachable or result uncertain

- **WHEN** the paired phone disconnects during a command
- **THEN** the watch shows connection status, prevents new writes while disconnected and reconciles the original action when connectivity returns

#### Scenario: Read-only viewer

- **WHEN** the other player opens the game while the organizer scores
- **THEN** the score refreshes and the viewer has no scoring controls

### Requirement: Follow shared game dismissal on Wear OS

Wear OS SHALL let the game organizer select **Finish** for an eligible completed game and submit the action through the paired phone. A watch showing that game for either participant SHALL return to game selection after it receives the saved dismissal, including after reconnect.

#### Scenario: An organizer finishes the game from a watch

- **WHEN** the organizer selects **Finish** on a connected watch and the paired phone confirms it was saved
- **THEN** the watch returns to game selection and the same dismissal reaches the other participant's open views

#### Scenario: A watch misses the dismissal

- **WHEN** a disconnected watch reconnects with the participant's scoreboard still selected and reads a dismissal saved after the view opened
- **THEN** it returns to game selection
- **AND** opening the completed game again can still show the saved result

#### Scenario: An action cannot be confirmed

- **WHEN** the watch cannot confirm whether **Finish** was saved
- **THEN** it shows that the action is unconfirmed and reconciles with the paired phone before navigating on the organizer's behalf

### Requirement: Announce switch hands on the watch

While either participant is viewing a live game on a connected Wear OS watch, the watch SHALL speak “Switch hands” when the saved combined score advances to a positive multiple of two points in a game to 11 or five points in a game to 21. Each boundary SHALL cue once per open view. The cue SHALL respect watch audio settings and SHALL never be submitted as a voice command.

#### Scenario: Either participant crosses a boundary

- **WHEN** a game to 11 reaches 1–1 or a game to 21 reaches 3–2 while the watch is following the game
- **THEN** the watch plays one short cue, including for a participant who cannot score

#### Scenario: The same boundary is seen again

- **WHEN** a read is repeated, a point is undone and restored, or a reconnect returns the already reached score
- **THEN** the watch does not repeat the cue for that boundary

#### Scenario: The watch opens a saved score or the game ends

- **WHEN** the watch first opens a game, catches up after losing its connection, or reads a finished game
- **THEN** it shows the saved score without playing an old cue

#### Scenario: Local speech is unavailable

- **WHEN** the boundary is reached and the watch has no usable local speech
- **THEN** the watch gives a brief vibration and continues to show and accept the same game actions
