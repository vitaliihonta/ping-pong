## Context

The clients receive caller-relative relationships. Only records in the friends state represent accepted friendships. Competition creation already submits the explicitly confirmed player IDs and still allows the organizer to sit out.

## Goals / Non-Goals

Make trusted players easy to find and let the organizer check the exact roster before creating it.

## Decisions

- Join the caller's relationships with the existing directory and display a Suggested friends group above the remaining players. Preselect accepted friends and the organizer. Track explicit checkbox choices so a refresh cannot reselect a friend the organizer removed.
- Keep outgoing and incoming requests in the regular directory group. If friendship data cannot be retrieved, the full directory remains available as a manual roster.
- Send only the checked player IDs through the existing endpoint. The server validates the roster as before and does not infer a friend group. There are no storage or watch contract changes.

## Risks / Trade-offs

The suggested roster can contain several friends. Checked boxes and explicit creation let the organizer review or remove every suggested player.
