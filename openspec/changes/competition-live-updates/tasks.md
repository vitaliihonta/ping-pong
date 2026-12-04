## 1. Transport feasibility

- [x] 1.1 Complete the prerequisite application refactor. Verify a bounded SSE stream on the local Worker path and identify the browser and Android Access checks that require an authorized staging environment. Measure an HTTP polling baseline.

## 2. NestJS and D1

- [x] 2.1 Add the revision migration, versioned detail snapshots, and post-commit response metadata without changing existing mutation DTOs.
- [x] 2.2 Verify local D1 migration compatibility, atomic revision changes, no-op retries, rollback, and scoring or terminal transition races.

## 3. Cloudflare Worker and Durable Object

- [x] 3.1 Add registration- and competition-authorized subscriptions, private fan-out, heartbeat and lease handling, bounded buffering, and a switch to disable SSE.
- [x] 3.2 Publish only from successful authoritative mutation responses. Verify origin, expiry, isolation, disconnect cleanup, and continued HTTP writes during a relay failure.

## 4. Web and Android phone

- [x] 4.1 Add same-origin EventSource and coalesced snapshot reconciliation to the current web competition view.
- [x] 4.2 Add lifecycle-scoped authenticated SSE on Android phone and integrate with saved competition state and existing sign-in handling.
- [x] 4.3 Verify stale-state feedback, notification deduplication, delayed and out-of-order reads, foreground polling and reconnection without extra scoring requests.

## 5. End-to-end verification

- [x] 5.1 Exercise Android-to-web and web-to-Android changes across two concurrent games and through disconnects, an expired session, a lost notification, and a relay restart. Record latency, read load, and cleanup.
- [x] 5.2 Run repository checks, Android build and lint, and verify an older client still reads and writes normally. Document the results and any limit that blocks enabling SSE.
