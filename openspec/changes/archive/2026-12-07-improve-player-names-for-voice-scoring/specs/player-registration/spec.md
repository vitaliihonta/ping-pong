# Spec Delta

## ADDED Requirements

### Requirement: Edit a player display name

A registered player SHALL be able to change their own display name on web and Android phone. The saved name SHALL appear in the player's profile, the directory, and scoreboards, including on paired Wear OS, on their next successful refresh. The player's existing identity and game records SHALL stay attached to the same player ID.

#### Scenario: Rename on web or Android phone

- **WHEN** a player saves a valid name on web or Android phone
- **THEN** the client shows the saved name and subsequent reads on the other clients show it for the same player
- **AND** existing games still show the same results and scoring history for that player

#### Scenario: Save is rejected

- **WHEN** a player submits a blank name, an unregistered caller attempts a save, or a request attempts to target another player's profile
- **THEN** the system rejects the request and preserves the saved profile

### Requirement: Manage spoken aliases on a player profile

A registered player SHALL be able to add, change, and remove up to five spoken aliases in their own profile on web and Android phone. Aliases SHALL support names in different languages and be visible in the owner's profile and editor. The directory and scoreboards SHALL use the player's display name.

#### Scenario: Save or clear aliases

- **WHEN** a player saves a list of zero to five valid aliases
- **THEN** that list replaces their saved aliases, and the owner's profile and editor show the new aliases on each client after it loads the saved profile
- **AND** if the list is empty, the profile hides the aliases section

#### Scenario: Invalid list

- **WHEN** the list has more than five entries, a blank entry, or entries that differ only by case or surrounding whitespace
- **THEN** the system explains the validation failure and preserves the previously saved profile

#### Scenario: Profile predates aliases

- **WHEN** an existing player who has never saved aliases opens the editor
- **THEN** the alias list starts empty
