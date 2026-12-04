# Verification

## Local checks

- `npm run check` passed all 14 tests. Miniflare exercised the D1 migration, rollback, idempotent point retries and terminal races. A separate local Worker test ran the real Durable Object relay with a stub container and verified fan-out to two subscriptions.
- `npm run build`, Android phone debug build and lint, and strict OpenSpec validation passed.
- The Chrome regression walkthrough covered competition creation, game setup, scoring to both targets, rematch, abandonment, and navigation.
- Chrome and an isolated API 35 Android emulator build used a localhost fixture with in-memory competition data. One client saved a point and the other rendered it in both directions. The observer stayed on the selected game while a second game was open. The fixture also exercised stale reads, a dropped hint, a relay restart, session rejection, and disabled-mode polling.
- A final run verified that Android reopened its stream on foreground entry and retried a point with the same action ID after the save response was lost. The fixture recorded one score increment. Chrome exposed the retry action while offline, even though its reconciliation read was paused.

One instrumented run measured 314 ms from an Android save to the Chrome update after a stale read. The first Android UI inspection observed the Chrome save within 2.1 seconds, including the inspection delay. A deliberately dropped hint recovered in 23.1 seconds. With streaming disabled, one recurring detail read was observed in a 34-second window after startup. These are local samples. A representative p95 still needs to be measured on the intended Access path.

## Deployment verification

The localhost emulator build used a test-only API origin, certificate, and identity. The project owner confirmed live updates on their devices after enabling streaming on the deployed Worker. Streaming now runs by default. Disconnect cleanup and representative latency through Cloudflare Access remain unmeasured.
