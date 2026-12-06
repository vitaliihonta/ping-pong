# Design

## Context

D1 already requires competition_games.creator_id and NestJS returns creatorId in snapshots. Current point and rematch paths check the competition organizer.

## Goals / Non-Goals

Use the existing creator as the immutable game organizer. The individual abandonment and competition-closure permissions remain governed by their existing requirements.

## Decisions

At creation, derive identity from the authenticated session and require both roster membership and participation in the requested pair. At rematch creation, validate the source game, creator, returning pair and competition status at commit. Save the direct rematch link for navigation and the source correction lock.

Use the game creator in both service authorization and the DAO point-action predicate. Preserve idempotency and atomic score writes through the existing private D1 gateway. React and Android use creatorId for scoring and rematch controls and handle denied stale requests by refreshing the snapshot.

All games served after the event-history cutover are created under the participating-starter rule.

## Risks / Trade-offs

Older clients may offer controls to the wrong viewer → enforce authorization on the server first and verify direct requests using distinct game and competition organizers.

## Migration Plan

Release the ownership checks with the event writer during the one-time cutover described in [the history design](../record-game-event-history/design.md). The existing creator column supplies ownership. Release the web and phone controls against that API.
