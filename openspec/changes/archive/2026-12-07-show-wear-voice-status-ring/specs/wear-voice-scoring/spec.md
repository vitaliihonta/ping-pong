# Spec Delta

## ADDED Requirements

### Requirement: Show voice activity around the Wear OS scoreboard

While voice scoring is armed, the Wear OS points page SHALL show a circular highlight with distinct Uchiha theme colors for listening, recording a command, and waiting for the response. The states SHALL be distinguishable without color alone and available to assistive technology. Routine state text SHALL leave the points page.

#### Scenario: An armed session hears a command

- **WHEN** voice scoring is ready, detects speech for a command, and sends the clip for recognition
- **THEN** the ring changes from listening to recording to waiting and returns to listening once the request completes and the session is ready again

#### Scenario: Speech arrives during a pending request

- **WHEN** another sound or command is detected before recognition or saving completes
- **THEN** the ring continues to show waiting while the previous request is pending

#### Scenario: Voice scoring stops or encounters an error

- **WHEN** the organizer disarms voice scoring or the session stops because microphone access or the connection is unavailable
- **THEN** the ring clears and the actions page shows any actionable error

#### Scenario: Preview a command

- **WHEN** the organizer uses voice preview
- **THEN** the actions page still shows the transcript and matched action or the failure
