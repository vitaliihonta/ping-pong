# Spec Delta

## ADDED Requirements

### Requirement: Dismiss a finished game for its participants

After a game has a saved winning result, its organizer SHALL be able to select **Finish** to dismiss the scoreboard for both participants. On web and Android phone, dismissal SHALL return participants viewing that game to its competition. The result SHALL stay available for review and rematch.

#### Scenario: The organizer finishes a game for both players

- **WHEN** the organizer selects **Finish** and the dismissal is saved
- **THEN** both participants' open views of that scoreboard return to the competition, including on another device
- **AND** the saved score and winner stay visible in the competition's game list

#### Scenario: A participant reconnects

- **WHEN** a participant misses the save and reconnects with that same scoreboard still selected
- **THEN** the app returns that view to the competition after reading the saved dismissal
- **AND** deliberately opening the saved game afterward shows the result without sending the player back again

#### Scenario: Another viewer is unaffected

- **WHEN** the organizer finishes a game while someone is viewing as a spectator or has another game open
- **THEN** that view stays in place

#### Scenario: The opponent exits locally

- **WHEN** the opponent leaves the scoreboard using a local exit
- **THEN** only their own view closes and the shared dismissal stays unset

#### Scenario: A finish request is ineligible

- **WHEN** someone other than the organizer requests shared dismissal, or a request refers to a winning result that has since been undone or rematched
- **THEN** the request is rejected and no shared dismissal is created for that attempt
