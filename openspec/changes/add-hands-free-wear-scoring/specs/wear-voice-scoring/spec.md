## Purpose

Allow an organizer holding a paddle to operate the active game by speaking player names to a paired watch.

## ADDED Requirements

### Requirement: Score successive rallies hands-free

After a single activation for the selected game, Wear OS SHALL accept successive point commands through native watch speech recognition without another tap between rallies. The organizer SHALL be able to select English, Ukrainian or Czech and use both point-first and name-first forms.

#### Scenario: Both forms mean one point

- **WHEN** the organizer says “Point for Anna” or “Anna one”, “Бал для Анни” or “Анна один”, or “Bod pro Annu” or “Anna jedna” in the selected language
- **THEN** each distinct accepted utterance awards exactly one point to Anna at any current score

#### Scenario: Hands occupied

- **WHEN** the organizer lowers their wrist, plays another rally, then calls the next point
- **THEN** the armed watch handles the next utterance without manual reactivation and vibrates after a confirmed save

#### Scenario: Uncertain player

- **WHEN** a name matches both players or a phrase cannot be resolved
- **THEN** the watch signals that the point was not saved and accepts a hands-free retry using a distinct spoken name

### Requirement: Keep voice actions scoped to the game

Voice commands SHALL use the same authenticated point and correction rules as watch buttons. Only a final, unambiguous command in an armed organizer session SHALL cause a write. Voice Undo point and Redo point SHALL act only on eligible points.

#### Scenario: Partial or repeated result

- **WHEN** the recognizer returns partial text and repeated final callbacks for one utterance
- **THEN** at most one action reaches the saved history

#### Scenario: Game or account changes

- **WHEN** the game selection or account changes or the organizer disarms voice
- **THEN** listening for the previous game stops and late results cannot modify either game

#### Scenario: Listening unavailable

- **WHEN** the selected language or watch recognizer is unavailable, permission is refused or phone connectivity is lost
- **THEN** the watch reports the condition and shows the available manual controls
