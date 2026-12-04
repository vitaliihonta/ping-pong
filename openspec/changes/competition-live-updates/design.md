## Context

The stacked feature tip has working creation, rematches, scoring, abandonment and closure. NestJS currently reads the competition, roster and games in one D1 batch. Browser detail screens share the same TanStack Query key and already offer Refresh. The Android phone has a refresh action and a request-wide busy flag. The Wear OS module is a display placeholder with no live competition consumer.

The backlog describes seeing a match-number change on another device. The shipped model has competition and game IDs, an ordered game list, and potentially several running games. It does not have a mutable match number or selected game shared between devices. The first release updates the list and saved score for the game each viewer chose to open. An observer stays on that game when another device opens a different game. Sharing a selected game or introducing numbered matches requires an explicit product decision.

The refactor proposal preceding this branch keeps operation ordering in the D1 write module and gives each client a single refresh path. Those are dependencies for implementation. This proposal can be reviewed while that work is still planned.

## Goals / Non-Goals

**Goals**

- Preserve NestJS and D1 as the authority for permissions, scores, timers, action retries and results.
- Show a confirmed change promptly on both foreground clients and continue to recover if transport fails.
- Keep the implementation small enough for a private app and measurable before increasing scope.

**Non-goals**

Background push notifications, shared navigation or active game selection, live updates on Wear OS, spectators outside the existing Access policy, global competition browsing updates, friendship or avatar events, read receipts, durable event replay and offline command queues are outside the first release.

## Decisions

### Transport considered

| Option                                     | What it buys                                                                                                                                                     | What it costs in this repo                                                                                                                                                                                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foreground polling                         | Reuses the current deployment and verified HTTP requests. Easiest recovery and useful as a behavioral baseline.                                                  | Checking every two seconds would make about 1,800 detail reads per continuously viewing client per hour before user activity. Longer intervals make scores visibly lag.                                                             |
| SSE hosted in NestJS                       | Native one-way event framing and direct access to write outcomes.                                                                                                | Couples streams to the NestJS container and its restarts. In-process subscriber state would need a separate design if containers ever scale out. Long connections also need verification against the container lifecycle.           |
| SSE from a per-competition Durable Object  | Simple one-way feed, native browser EventSource, streaming HTTP on Android, and no new container outbound route. The object can fan out one hint to all viewers. | Adds a binding and an ephemeral subscriber registry, and accrues compute duration for open objects. Buffering and auth behavior need a deployment-path check before release.                                                        |
| Durable Object WebSockets with hibernation | Better idle-duration economics at higher concurrency and support for bidirectional traffic if needed later.                                                      | An upgrade path must preserve the Cloudflare WebSocket response. Android needs a WebSocket adapter, and both clients need explicit heartbeat and recovery handling. The current write protocol gains nothing from bidirectionality. |
| Durable outbox with queue delivery         | A durable record of every committed update offers stronger delivery guarantees and supports downstream consumers.                                                | Adds dispatch, replay, retention and monitoring. The use case only requires convergence to a current snapshot.                                                                                                                      |

Start with SSE from the Worker and a per-competition Durable Object. Keep a low-rate foreground HTTP refresh for recovery. Revisit hibernating WebSockets if measured streaming duration or concurrency is outside the budget, or if a concrete bidirectional feature arrives. If SSE proves unreliable through the intended Access path, keep polling as the fallback and validate the alternative transport before shipping live push.

### Data and commit contract

- Add a non-negative, monotonic competition revision to D1, with existing competitions starting at zero. Use additive versioned SQL in `deploy/migrations`. The detail DTO gains an additive revision field from the same transactional read as the roster and games. It versions competition and game state, not independent player avatar changes.
- Update the revision atomically when a game is inserted or changes saved score, status, winner, or end time, or when the competition closes. Prefer small D1 triggers on the affected tables. A competition end can advance the revision more than once because it closes several games in one transaction. Revisions may skip values. Equal values and gaps require no special replay.
- Preserve the exact point insert/apply and end/abandon batch ordering. Read the updated revision after affected statements in the same commit, rather than relying on a row returned before triggers finish. Verify trigger behavior and top-level `changes()` in Miniflare. Retried operations that change nothing leave the revision unchanged. Rolled-back writes cannot expose a new revision.
- Successful covered writes report the committed competition ID and revision to the Worker through internal response metadata. Keep public mutation bodies backward compatible. The existing Worker reads and strips the metadata, trusts it only on successful responses from the private container, validates IDs and revisions, and schedules best-effort publication through a binding with `waitUntil`. The public request cannot supply this metadata. Notification delivery cannot change a successful mutation response.
- A Worker failure after a commit can drop a hint. That is a supported case corrected by a snapshot read. There is no separate event store, durable outbox, dependency on notification order, or expanded container egress. D1 remains behind the existing intercept.

### Subscription and identity contract

- Expose `GET /api/competitions/:id/events` at the Worker. Authenticate with the existing Cloudflare Access identity, enforce the existing registered-player policy by authorizing the corresponding competition through the private NestJS path, and use the same permission to view as for HTTP detail. Reject unregistered viewers, nonexistent competitions, and invalid IDs before connecting. Browser requests with a supplied Origin must match the app origin. Verify the behavior for same-origin EventSource requests that omit Origin and cross-origin credentialed requests. Keep CORS disabled and evaluate browser request context such as Fetch Metadata for rejecting cross-site requests.
- Browser EventSource uses cookies on the same origin. Android opens the same HTTPS route with its existing bearer credential. Credentials stay in cookies or Authorization headers. The Durable Object never receives identity, cookies or bearer tokens. Its subscribe and publish entry points are called through a private binding.
- The stream uses `text/event-stream`, no-store/no-transform, a `ready` frame, a `heartbeat` frame while idle, and `competition-changed` with integer revision in JSON. The route already names the competition. There are no player names, scores, contact details or private tokens in the messages. No client message can write application state. Clients treat the revision as a lower bound for a refresh, even if several commits have already happened.
- Begin with an approximately 15-second idle heartbeat and a fixed short connection lease, proposed at two minutes. Reconnect under the same authorization checks and use a shorter lease if a verified session has less time remaining. Treat terminal auth failures as a signed-out state or a registration error using the existing app flow. When EventSource cannot expose an HTTP status, probe existing protected JSON reads with backoff and close the EventSource on a confirmed auth failure. Revocation is bounded by the lease where it cannot be detected mid-stream.
- The relay holds only active connections. Bound connections per competition and any queued bytes per connection, disconnect slow readers, and release timers and listeners on close. A transient relay restart has no durable state to restore. Clients are responsible for reconnect and snapshot recovery.

### Client reconciliation

- Load the initial detail normally. After registering a live subscription, reconcile on `ready` so a commit between the initial GET and subscription cannot be lost. Trigger the same refresh after resume, manual refresh, reconnect, or a revision newer than the applied detail. Handle connect-before-write, write-before-connect, and one write racing the first read.
- Coalesce bursts into one in-flight detail read and a trailing refresh if a newer revision was seen while it was pending. A late detail, mutation response, or message from another competition or app session cannot overwrite a newer accepted snapshot. Following a mutation the acting client may immediately use the confirmed response through the shared refresh module, but only a complete versioned detail advances the applied snapshot revision. A push hint never increments a score.
- Keep a foreground reconciliation read during healthy connections as well, initially every 30 seconds with jitter. It repairs lost hints even when a stream did not disconnect. When disconnected, show a concise stale or reconnecting treatment while retaining the last known state, then retry with bounded exponential backoff and jitter. Resume and foreground entry trigger an immediate fetch. Leave the stream and timers when the view changes competition, the app goes to the background, the competition becomes ended, or the session is cleared.
- On web, scope one EventSource to the visible detail or scoreboard for the current competition, with TanStack Query remaining the source of saved UI state. On Android phone, follow the visible screen lifecycle and use a cancellable streaming adapter around the existing HTTPS credential transport. The existing JSON helper buffers the response, so the stream needs a distinct read loop with bounded parsing and a read timeout longer than the heartbeat. Do not copy the existing global busy flag into the stream. Pending point-action IDs and the timer's authority stay with their existing state.
- Keep a viewer's selected scoreboard or form intact while new data arrives. Disable newly invalid actions using saved state and existing backend errors. Honor the existing winner celebration, accessible score announcements, and reduced-motion behavior without replaying them for duplicate hints.

### Measurement and rollout feasibility

1. Prove a minimal authorized stream through the local Worker split and container behavior. Use a disposable or staging Access environment only when authorized to verify streaming on iPhone Safari and the Android phone bearer path, reconnect behavior, headers, idle timeouts and the failure mode when Access expires. Check that the SSE object, rather than a held-open NestJS request, owns each subscription.
2. Run an end-to-end two-client scenario in both directions. Record a provisional warm-path target of p95 at or below two seconds from the successful save to the observer's rendered state under representative test conditions. With a deliberately dropped hint, verify foreground convergence within one scheduled refresh plus a successful read. Treat this as a test target, not a network SLA.
3. Exercise an update burst, slow reader, old client, expired viewer, unrelated competition, two running games, stale read, duplicate point, failed D1 batch, relay shutdown, and an Android background/foreground or browser visibility cycle. Record open streams, duration, reconnect rate, fan-out errors, snapshot read volume, and write-to-view latency without logging tokens, email, or payloads.
4. Keep a feature switch for live subscriptions. When disabled or unavailable, HTTP mutations, manual refresh and foreground polling still work. Check local migrations against pre-change data. A later rollout requires an additive D1 migration before enabling the new path and can be reverted at the application switch without undoing stored revisions.

## Risks / Trade-offs

- Multiple observers still make snapshot reads after a write. Coalesce hints, measure active clients and D1 read volume, and consider a narrower read only when profiling warrants it.
- Foreground polling adds an initial estimate of 120 detail reads per uninterrupted viewer-hour before user actions and jitter. SSE duration is shared by viewers in the same competition object, and the platform bills active duration. Validate usage against the actual account and expected sessions.
- EventSource does not report all HTTP auth errors directly. The protected JSON read remains the diagnostic path. Test simultaneous expiry and reconnect loops in real browsers and Android.
- Session lease, buffering and proxy behavior on the target Access configuration are unverified. Confirm them before enabling live subscriptions.
- D1 trigger execution is sensitive to current transactional guards. Require local persisted-state and concurrency checks before adding notifications. Keep HTTP reads on a path that sees the committed revision.

## References

- [Server-sent events and EventSource](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- [Cloudflare Workers streaming responses](https://developers.cloudflare.com/workers/runtime-apis/streams/)
- [Cloudflare Workers execution and waitUntil limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare Access cookies and Managed OAuth](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/)
- [Cloudflare Durable Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [WebSocket hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [D1 transactional batches](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [SQLite change counting and triggers](https://www.sqlite.org/c3ref/changes.html)
