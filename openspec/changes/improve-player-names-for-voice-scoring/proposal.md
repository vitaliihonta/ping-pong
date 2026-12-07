# Proposal

## Why

Organizers often call out nicknames or names in another language during a game. Players need to control the name shown on scoreboards and tell voice scoring which other names they answer to.

## What Changes

- Let signed-in players edit their own display name on web, including on iPhone, and on Android phone.
- Let players add, edit, or remove up to five spoken aliases in their own profile on web and Android phone.
- Include each active game's two display names and their saved aliases in the Gemma prompt for preview and live scoring.
- Exercise alias recognition manually in browser and watch after implementation. Defer accuracy measurement and comparative trials.

## Capabilities

### New Capabilities

### Modified Capabilities

- `player-registration` gains owner-only editing for display names and spoken aliases.
- `wear-voice-scoring` gains roster-scoped alias interpretation. Its base spec comes from the in-flight `add-hands-free-wear-scoring` change.

## Impact

The web and Android phone profile screens gain editing controls. Wear OS shows updated names through its existing scoreboard snapshots. NestJS owns validation and persists the profile in D1 through the existing database gateway. The private speech gateway receives the two players' aliases from NestJS for Gemma.
