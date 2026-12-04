## MODIFIED Requirements

### Requirement: Present scoreboard results consistently

The web and Android phone scoreboard SHALL emphasize player names, scores, point controls, and elapsed time. The scoreboard SHALL present a running timer in amber and a stopped timer in red, with accessible timer state and visible terminal result labels. The active screen SHALL omit the visible Scoreboard heading and standalone Live label and emphasize Abandon game for the organizer. The finished scoreboard SHALL dim the runner-up and show a static spark halo around the winning score.

#### Scenario: Game is won while the scoreboard is open

- **WHEN** either app displays a transition from active play to finished
- **THEN** the winning counter plays a celebration before settling into its static halo and the runner-up stays readable
- **AND** with reduced motion enabled the scoreboard shows the static treatment immediately

#### Scenario: Player opens a completed scoreboard

- **WHEN** a player opens a finished or abandoned game
- **THEN** a finished game shows its static winner treatment and an abandoned game shows no winner treatment

#### Scenario: Organizer views a running game

- **WHEN** the organizer opens a game in progress
- **THEN** the timer is amber, the scoreboard emphasizes players and scores, and the prominent Abandon game action still requires confirmation

## ADDED Requirements

### Requirement: Remind players to switch hands

The web and Android phone game screens SHALL display Switch hands in an in-progress game at every positive multiple of two combined saved points with an 11-point target and every positive multiple of five combined saved points with a 21-point target. The reminder SHALL clear outside those scores and when the game stops.

#### Scenario: Reach a reminder boundary

- **WHEN** an in-progress game to 11 reaches 1–1 or an in-progress game to 21 reaches 3–2
- **THEN** the game screen displays Switch hands

#### Scenario: Score outside a reminder boundary

- **WHEN** an in-progress game to 11 goes from 1–1 to 2–1
- **THEN** the reminder clears
