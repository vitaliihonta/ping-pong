## Context

The clients already navigate to the new detail on a successful create. The backend treats organizer and roster membership as independent and requires two distinct members. Both clients already load the directory and know the signed-in profile.

## Goals / Non-Goals

Reduce input for common competitions while preserving explicit roster confirmation and name editing.

## Decisions

- Seed the checklist with the signed-in player's ID and keep that player editable.
- Provide a localized date suggestion and, when two or more players are selected, a suggestion from the selected names. Use both names for pairs and the first two names plus a remaining count for larger groups. Apply suggestions only on selection so roster changes cannot overwrite typed text.
- On the detail page use a back arrow with a full-size hit area and an accessible name. The arrow routes to the competitions list even when opening a detail directly.
- Keep the existing POST payload, data ownership, error handling, and watch-to-phone contract.

## Risks / Trade-offs

The suggested date follows the device locale and calendar day. Players can edit it before submission.
