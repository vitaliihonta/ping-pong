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

1. **Share the Uchiha design system through a single token source.** Keep platform-independent values in a versioned JSON file at the workspace root under `design/uchiha/tokens.json`. Define semantic roles for header, panel, card, text, action, and status colors, plus named typography, spacing, and corner-radius scales. Generate checked-in CSS custom properties for the web and Kotlin token definitions for the Android phone app from the same file. Web maps the generated properties into its Tailwind theme and native Compose maps the Kotlin values into `MaterialTheme` and app-specific status roles. Interpret size tokens as web CSS units and Android dp or sp as appropriate. A repository check regenerates both outputs and fails if either is stale. Each client owns its UI components, navigation, responsive layout, and accessibility behavior. Both use the same result rules, name-derived player tint palette, and source paddle artwork for the website and launcher assets. Play the celebration only on the active-to-finished transition. Use a static halo for finished games and when reduced motion applies.
2. **Use creation time as the start.** Expose the existing game creation time and add a nullable game end time through a D1 migration. Stamp the end in the same D1 write as the winning point or abandonment. Both clients derive elapsed time from timestamps and update the display locally. This preserves a single clock across clients and avoids periodic writes. Creation from either client opens the scoreboard using the returned game ID. Older abandoned games can use the parent competition's end time. The duration of older finished games remains unavailable when no trustworthy end time exists.
3. **Keep abandonment atomic and scoped.** Expose a POST action at the existing competition game resource. NestJS checks registered identity and organizer ownership. The conditional D1 update requires the addressed game to be in progress in the addressed open competition. It writes status and end time together. A repeated authorized abandonment can return the already-abandoned state. A finished game yields a conflict and clients refresh the scoreboard. Competition closure continues to abandon all active games in its existing transaction and stamps each game with the closure time.
4. **Reach private R2 through a Worker gateway.** Bind the avatar bucket to the Worker as `AVATARS`. At container startup, the PingPong Durable Object registers `interceptOutboundHttp` for `ping-pong-avatars.internal`, targeting a dedicated Worker entrypoint. This follows the existing D1 gateway pattern and lets the container keep internet access disabled. The public Worker router forwards authenticated app requests to NestJS and exposes no route to this entrypoint.

   ```text
   Web or Android --> authenticated Worker route --> NestJS container
                                                     |
                         GET / PUT / DELETE via internal HTTP
                                                     v
                                    Worker avatar gateway --> private R2
   ```

   NestJS authorizes users, validates image size and format, and re-encodes thumbnails without source metadata. It calls `GET`, `PUT`, or `DELETE` on `/avatars/<key>` at the intercepted hostname. The gateway accepts only server-generated keys in the avatar namespace, enforces bounded binary writes and supported thumbnail content types, and maps the request to the corresponding `env.AVATARS` operation. It returns image bytes and their content type on reads, a missing-object result when applicable, and a failure on storage errors. R2 credentials and the binding stay in the Worker. NestJS owns the D1 pointer and only exposes a versioned app URL. It verifies the viewer is registered and the requested version is current before fetching the object. Android uses its authenticated API transport and web uses same-origin delivery under the existing CSP.
5. **Publish avatar replacements after upload succeeds.** Write to a fresh object key before updating the D1 pointer. Change the pointer conditionally against the current version to avoid racing replacements or removals. On conflict, discard the unreferenced upload. After a successful replacement or removal, delete the retired object. D1 image storage and Cloudflare Images were considered. A private R2 binding suits one normalized thumbnail per player and lets the app enforce its existing access rules.

## Risks / Trade-offs

- R2 and D1 operations can fail independently. Keep the active reference valid while replacing files. Log failed cleanup and provide reconciliation for orphaned objects before enabling uploads.
- Client clocks can skew. Clamp negative elapsed time and derive final durations from the two stored server timestamps.
- Existing Android versions need to keep reading player and competition responses. Use additive fields and retain the established status values and scoring API.

## Migration Plan

1. Create the private R2 bucket and bind it in local/test and deployed Workers. Add versioned migrations for the avatar reference and nullable game end time. Backfill abandonment times where the parent closure time is available.
2. Deploy compatible Worker and NestJS changes before shipping web and Android UI updates. Verify authenticated photo delivery and cross-client game state.
3. If rollback is needed, revert clients first. Retain the additive columns and R2 objects. A backend rollback during active timing support can leave games without finish timestamps, so verify recovery using the unavailable-duration fallback.
