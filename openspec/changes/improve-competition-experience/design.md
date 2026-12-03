# Design

## Context

React and Compose already consume the same competition and player API. NestJS owns authorization and persistence. Its compiled Kysely queries reach D1 through the private container intercept. The Worker authenticates the web and phone requests before forwarding them. The browser prototype records the agreed visual treatment.

## Goals / Non-Goals

**Goals**

- Keep game state and profile metadata authoritative on the server and reusable across both clients.
- Keep image bytes private and separate from competition and player JSON.

**Non-Goals**

- Wear OS gameplay screens or phone-to-watch protocol changes.
- Pause/resume, countdowns, and manual timer corrections.

## Decisions

1. **Port the prototype into existing screens.** Translate the Neutral direction into scoped Tailwind and Compose tokens. Share visual roles for header, panel, card, action, and status across clients. Preserve native navigation and accessibility. Reuse the backend winner and status for result styling. Play the animation only on the active-to-finished transition. Use a static halo for finished games and reduced motion. Derive player tints from names with a bounded palette. The mobile and Wear OS targets get adaptive launcher artwork from the same paddle mark as the web wordmark and favicon.
2. **Use creation time as the start.** Expose the existing game creation time and add a nullable game end time through a D1 migration. Stamp the end in the same D1 write as the winning point or abandonment. Both clients derive elapsed time from timestamps and update the display locally. This preserves a single clock across clients and avoids periodic writes. Creation from either client opens the scoreboard using the returned game ID. Older abandoned games can use the parent competition's end time. The duration of older finished games remains unavailable when no trustworthy end time exists.
3. **Keep abandonment atomic and scoped.** Expose a POST action at the existing competition game resource. NestJS checks registered identity and organizer ownership. The conditional D1 update requires the addressed game to be in progress in the addressed open competition. It writes status and end time together. A repeated authorized abandonment can return the already-abandoned state. A finished game yields a conflict and clients refresh the scoreboard. Competition closure continues to abandon all active games in its existing transaction and stamps each game with the closure time.
4. **Use private R2 for photo bytes.** Add a bucket binding and a narrow, private container intercept for avatar object reads, writes, and deletes. Keep its hostname inaccessible from the public router. NestJS handles identity, ownership, size limits, image validation, and thumbnail re-encoding without retaining source metadata. Clients upload through the existing authenticated same-origin API. Player responses expose an optional versioned app URL built from player ID and version, while D1 stores the opaque object reference. Reads verify the viewer is registered and that the version is the current one. Android loads photos using the authenticated API transport. The web uses same-origin image delivery under the existing CSP.
5. **Publish avatar replacements after upload succeeds.** Write to a fresh object key before updating the D1 pointer. Change the pointer conditionally against the current version to avoid racing replacements or removals. On conflict, discard the unreferenced upload. After a successful replacement or removal, delete the retired object. D1 image storage and Cloudflare Images were considered. A private R2 binding suits one normalized thumbnail per player and lets the app enforce its existing access rules.

## Risks / Trade-offs

- R2 and D1 operations can fail independently. Keep the active reference valid while replacing files. Log failed cleanup and provide reconciliation for orphaned objects before enabling uploads.
- Client clocks can skew. Clamp negative elapsed time and derive final durations from the two stored server timestamps.
- Existing Android versions need to keep reading player and competition responses. Use additive fields and retain the established status values and scoring API.

## Migration Plan

1. Create the private R2 bucket and bind it in local/test and deployed Workers. Add versioned migrations for the avatar reference and nullable game end time. Backfill abandonment times where the parent closure time is available.
2. Deploy compatible Worker and NestJS changes before shipping web and Android UI updates. Verify authenticated photo delivery and cross-client game state.
3. If rollback is needed, revert clients first. Retain the additive columns and R2 objects. A backend rollback during active timing support can leave games without finish timestamps, so verify recovery using the unavailable-duration fallback.
