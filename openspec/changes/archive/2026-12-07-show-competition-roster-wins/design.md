# Design

## Context

Both competition detail views already read the complete roster and the competition's saved games. The game model includes status and winner ID and existing snapshot reconciliation handles corrections.

## Goals / Non-Goals

**Goals**

- Keep win totals consistent with the results currently displayed in competition detail.

**Non-Goals**

- Player rankings and statistics across competitions are outside this change.

## Decisions

1. In the web competition page and Android phone competition UI, build a count by winner ID from the saved games in that competition. Count only games with a finished status and a saved winner ID, then show the count on each existing roster row, defaulting to zero. Recompute from the accepted snapshot after scoring or correction. This keeps totals consistent without a separate API request, duplicated persistence, or changes to the paired-watch contract.
2. Preserve roster order and use a visible win label or a labeled count with correct pluralization. Keep the row readable with a long player name, a narrow web viewport, or larger Android text settings.

## Risks / Trade-offs

- A transient optimistic score could overcount a result that is later rejected. Source the count from the accepted detail snapshot and verify undo and redo with a second observing client.
