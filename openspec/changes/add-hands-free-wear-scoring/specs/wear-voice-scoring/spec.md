## Purpose

Allow an organizer holding a paddle to operate the active game by speaking player names to a paired watch or the web scoreboard.

## ADDED Requirements

### Requirement: Score successive rallies hands-free

After one activation for the selected game, Wear OS and the web scoreboard SHALL interpret successive commands in English, Ukrainian or Czech without a language selection. Whisper on Cloudflare Workers AI SHALL transcribe speech. Commands SHALL refer to the current players by profile name without requiring per-game setup.

#### Scenario: Both forms mean one point

- **WHEN** the organizer asks for one point for Anna in English, Ukrainian or Czech, including “Point for Anna” and “Anna one”
- **THEN** each distinct accepted utterance awards exactly one point to Anna at any current score

#### Scenario: Hands occupied

- **WHEN** the organizer lowers their wrist, plays another rally, then calls the next point
- **THEN** the armed client handles the next utterance without manual reactivation, the web scoreboard shows the confirmed save, and Wear OS vibrates after a confirmed save

#### Scenario: Uncertain player

- **WHEN** a name matches both players or a phrase cannot be resolved
- **THEN** the score stays the same and the armed client asks the organizer to try again with a distinct spoken name

#### Scenario: Command interpreter suggests the wrong player

- **WHEN** a clear scoring transcript explicitly names one player and the interpreter suggests awarding the other player a point
- **THEN** the score change uses the player named in the transcript, including supported inflections and transliterations of the profile name

#### Scenario: A short pause within a command

- **WHEN** the organizer says a player's name, pauses for less than one second, and then says “one”
- **THEN** both parts reach the recognizer in the same clip and a name alone does not award a point

#### Scenario: A malformed transcript

- **WHEN** Whisper returns `.4 V` or another transcript that lacks a complete accepted command
- **THEN** the score stays the same and the armed client reports an unclear command

### Requirement: Keep voice actions scoped to the game

Voice commands SHALL use the same authenticated point and correction rules as manual controls. Only a final, unambiguous point or undo command in an armed organizer session SHALL cause a write. Voice undo SHALL act only on the latest eligible point. Redo SHALL remain available through eligible manual controls.

#### Scenario: Cancel the previous point in natural language

- **WHEN** the organizer says “Canceled”, “Скасовано”, “Zrušeno”, or another clear request to undo the previous point in one of the three languages
- **THEN** the system undoes the last eligible point in the active game

#### Scenario: Request spoken redo

- **WHEN** the organizer asks to redo or restore a point by voice
- **THEN** the score and history stay the same

#### Scenario: Repeated delivery of one clip

- **WHEN** delivery, transcription, or scoring is retried for the same utterance ID
- **THEN** at most one action reaches the saved history

#### Scenario: Game or account changes

- **WHEN** the game selection or account changes, the watch locks, the web scoreboard becomes hidden or is left, or the organizer disarms voice before transcription returns
- **THEN** capture for that session stops and the late result cannot start a scoring action for either game

#### Scenario: Listening unavailable

- **WHEN** microphone permission is refused, the browser cannot capture audio, the paired phone or backend is unreachable, or Whisper is unavailable
- **THEN** the affected client reports the condition, keeps eligible manual controls visible, and stops accepting voice commands until rearmed

### Requirement: Limit audio to the armed game

Wear OS and web SHALL disclose cloud transcription at activation and capture audio only while armed. Wear OS SHALL send bounded speech clips through the paired phone. Web SHALL send its own bounded clips to the authenticated API. The system SHALL discard audio after processing and exclude clips and transcripts from logs and persistent storage.

#### Scenario: Silence and rally breaks

- **WHEN** the armed client detects no speech during a rally break
- **THEN** no audio is uploaded for that interval and the client stays ready for the next utterance

#### Scenario: Connection lost during play

- **WHEN** a selected game's voice session loses its connection
- **THEN** the client discards unsent audio and reconnecting does not cause a prior clip to be transcribed or scored

### Requirement: Preview cloud recognition

The organizer SHALL be able to preview speech from the same microphone and Whisper path each client uses for live voice scoring. Preview SHALL display the final transcript and matched action or distinguish capture, transport, transcription, and command matching failures.

#### Scenario: A valid command in preview

- **WHEN** the organizer speaks a valid command in preview
- **THEN** the client shows the transcript and intended action while the score and history stay the same
