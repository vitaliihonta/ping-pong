# Spec Delta

## ADDED Requirements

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
