# Tasks

## 1. D1 and persistence

- [ ] 1.1 Implement the versioned cutover migration and schema in design.md. Test on populated isolated D1 with a rematch, invitations and point actions. Verify the competition tables are empty, player and friendship rows match exactly, foreign keys pass and re-running the migration runner preserves newly created games.
- [ ] 1.2 Record creation, awards, derived finishes, explicit and competition-driven abandonment and rematch links atomically with projections. Compare full replay to saved snapshots for concurrent writes in isolated D1.

## 2. NestJS corrections

- [ ] 2.1 Expose correction eligibility, target and version on authorized reads. Verify a non-organizer cannot submit either correction through a direct request.
- [ ] 2.2 Implement undo/redo with linked events, branch invalidation, idempotency and stale-target rejection. Exercise multi-level undo/redo, winning-point reopen, elapsed time, rematch and closure races in the local D1 suite.

## 3. Integration

- [ ] 3.1 Rehearse the documented cutover in staging with the Worker already stopped. Resume with the event-writing release, verify event 1 records creation at 0–0, then use two authenticated client sessions to score, undo, redo and start a rematch. Check both snapshots, the corrected rally sequence and the immutable source result. Run npm run check.
