## Why

The registered-player directory lists eligible players but offers no way for two players to establish a friendship. A recipient-approved relationship supports finding familiar players again.

## What Changes

- Let registered players request friendship and recipients accept it from the web and Android phone player directory.
- Show a request as pending for both players and the accepted relationship as Friends.
- Persist relationships in D1 and expose only a caller's own relationships.

## Capabilities

### New Capabilities

- `player-friendships` covers sending, accepting, and viewing mutual relationships.

### Modified Capabilities

## Impact

NestJS owns the friendship API and D1 persistence. React and the Android phone directory consume that API. The Wear OS companion is unaffected. The existing private Worker-to-D1 transport carries the queries.
