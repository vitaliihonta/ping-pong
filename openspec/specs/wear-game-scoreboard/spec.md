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
