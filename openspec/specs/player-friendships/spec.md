# player-friendships Specification

## Purpose

Let two registered players establish a mutual relationship after the recipient accepts a request.

## Requirements

### Requirement: Send a friend request to a registered player

A registered player SHALL be able to request friendship with another registered player from the web or Android phone directory. The system SHALL store at most one relationship for a pair. A request SHALL remain pending until its recipient accepts it.

#### Scenario: Send a request

- **WHEN** a registered player sends a request to another registered player
- **THEN** the sender can see it as outgoing and its recipient can see it as incoming

#### Scenario: Crossed or repeated requests

- **WHEN** both players send requests to each other or the same sender retries
- **THEN** there is a single relationship and the original recipient still has to accept it

#### Scenario: Target is ineligible

- **WHEN** a caller targets their own account or an unknown player
- **THEN** the system rejects the request without creating a relationship

### Requirement: Accept and view a friendship

Only the recipient of a pending request SHALL be able to accept it. Both parties SHALL see the friendship after acceptance on the web and Android phone. The API SHALL require registration and expose relationship state only to its members.

#### Scenario: Recipient accepts

- **WHEN** the recipient accepts or retries acceptance
- **THEN** both parties see Friends and the same accepted relationship persists

#### Scenario: Sender attempts acceptance

- **WHEN** the sender attempts to accept their own request
- **THEN** the system rejects the operation and preserves the existing state

#### Scenario: A third player checks their relationships

- **WHEN** an unrelated registered player opens the directory or lists their own relationships
- **THEN** the other pair's relationship is absent
