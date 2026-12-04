## Context

This audit uses the stacked feature tip `3e29a6d`. The current reference behavior includes the eight completed OpenSpec changes on that stack and the durable competition and player-registration specs. In particular, the completed rematch change supersedes the older any-player rematch requirement. Finish or archive those changes independently of this refactor.

The goal is to make the code easier to change safely. KISS means choosing the smallest implementation and keeping existing modules that already work. Apply SOLID where a responsibility or dependency changes independently. Use object composition for effects and state ownership, and functional techniques for calculation and transformation.

| Priority | Observed code                                                                                                                                                                                                                                  | Proposed improvement                                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | `apps/backend/src/competitions.ts` contains DTOs, identity checks, rule checks, D1 orchestration, view mapping, and route handlers. `competition-queries.ts` exposes ordered low-level statements for scoring and ending a competition.        | Keep one NestJS HTTP adapter and one competition application module. Make the order-sensitive statements private to the operation that runs them.     |
| 2        | Web detail and scoreboard pages each cancel, patch, and invalidate the same competition query around mutations. Creation separately seeds both detail and list data.                                                                           | Keep TanStack Query as the cache. Put the rules for applying successful writes and reconciling fresh detail in one feature module.                    |
| 3        | Android `PingPongModel` holds OAuth, credentials, navigation, profiles, photos, competitions, pending points, and the global busy flag. Competition requests replace the current model from copies captured before network calls.              | Move competition state transitions behind a focused interface. Keep session handling at the app level and provide separate foreground refresh state.  |
| 4        | Android `CompetitionScreens.kt` combines creation, detail, the scoreboard, clock, and winner treatment. Web and Android both implement roster defaults and scoreboard presentation with their own framework state.                             | Group code by the screen it serves and use pure local transformations for derived values. Preserve each platform's accessibility and layout behavior. |
| 5        | `deploy/database.test.js` covers most API behavior in one long fixture. It already exercises local D1 and races.                                                                                                                               | Reuse the existing HTTP and D1 test harness. Make the feature scenarios easier to locate while preserving isolation and concurrency coverage.         |
| 6        | Registration and friendship handlers share the existing verified-player lookup. Avatar normalization and delivery already have separate modules, and the Worker gateways are narrow adapters. The Android Wear activity renders a placeholder. | Keep the stable modules and the current Wear shell. Apply local cleanup only when it removes a specific duplication or responsibility problem.        |

The development-only web design prototype is intentionally separate from production routes. Leave it available for design comparison and avoid building shared production primitives around it.

## Goals / Non-Goals

**Goals**

- Preserve observable API status codes, error shapes and precedence, DTOs, rules, persistence, authorized routes, scoring retry behavior, and every completed interaction.
- Make the save and refresh paths easier to exercise through their existing public interfaces. Keep the resulting code navigable by feature.
- Make a later live subscriber able to request reconciliation without learning how the score is committed or how UI actions are rendered.

**Non-goals**

Folder or name changes for their own sake, platform unification, a shared Kotlin/TypeScript runtime, a new rules engine, repository base classes, new dependencies for state management, data migrations, and real-time transport are outside this change.

## Decisions

### Backend composition and persistence

- Keep controller methods responsible for decoding the existing HTTP input, resolving the registered actor through the existing Players module, and translating outcomes into the current responses. Group competition reads and commands behind one injected application class. Prefer explicit operations such as reading a detail, starting a game, recording a point, and ending a competition. Omit a generic request dispatcher or one class per route.
- Keep D1 as the authority for atomic operations. Group compiled reads and writes into named operations such as recording a point and ending a competition. First preserve each statement's semantics and adjacency. In particular, point insertion and score application share a batch and the latter depends on SQLite `changes()`. Ending the competition and abandoning running games has a similar dependency. Independent reads may check input or determine the existing error, while transactional guards still protect against concurrent closure and retries. The D1 provider and private Worker intercept stay in the call path.
- Keep win-by-two and the first terminal transition in the transactional implementation. Use pure functions for ID normalization, assembling a competition view, and deriving values from saved rows where the information is already available. Do not copy the transactional scoring calculation into application code as a second authority.
- Preserve the organizer-versus-game-creator distinction and the existing public player fields. Pass a clock or ID generator into a small operation only where deterministic input pays off in tests. Avoid new ports around the existing D1 provider, which already runs against real local D1.

### Web state and presentation

- Make the existing competition ID query key the owner of the saved detail. Centralize which mutations replace a whole detail, patch a saved game, or append a new game and when they invalidate the list or detail. Keep mutation-specific notifications, dialogs, retry controls, and route changes in their feature UI.
- Define one refresh entry point for the current competition. Prevent an earlier request or old route from replacing a newer result. Retain the last good detail during background refresh and preserve local form selections and the pending action ID. Use the existing TanStack Query cancellation and invalidation mechanisms and the existing request AbortSignal.
- Reuse feature-local pure derivations for fixed pairs, roster selection, suggested names, scoreboard status, and reminder cadence where that improves readability or makes a shared rule explicit. Use a single shared treatment only when there are real callers. Keep the existing Uchiha tokens and mobile and desktop presentation.

### Android state and presentation

- Keep the Activity and Compose shell in charge of lifecycle and navigation. Make a competition-focused state holder responsible for detail identity, saved games, and pending point actions. Keep the app model as the owner of account state and sign-in expiry, with one account reset path. The current credential store and HTTPS adapter remain the way to reach the server.
- Give the competition state holder a refresh operation keyed to the current competition and session, separate from the user-action busy flag. Reduce a successful response into the _current_ state only when the identity and request generation still match. Refreshes cannot drop an unconfirmed action or overwrite its UUID. Logout, navigation, and lifecycle changes invalidate old request results. Keep this in the existing coroutine/ViewModel setup.
- Move the creation form, competition detail and score presentation apart along their existing responsibilities if doing so lowers coupling. Put deterministic roster selection and reminder logic in pure Kotlin near their callers. Use local tests or equivalent scenarios on each platform where independent implementations have to agree.
- Keep the Wear activity as the existing placeholder. Any future phone-to-watch state contract requires a separate proposal and an actual consumer.

### Verification and stopping criteria

- Verify each slice through the existing HTTP/D1 tests and client entry points before moving to the next. Characterize currently unpinned ordering or authorization behavior at the public interface if a refactor would otherwise change it inadvertently. Include a lost point response and retry, concurrent closure, route/session changes during reads, both live game targets, and roster edits after a refresh.
- Prefer fewer places to change a rule, fewer sequencing constraints for callers, and tests at the public interface. Do not use line-count targets or split files solely because they are large.
- Compare against moving only code into new folders, adding a common application framework, or doing one large rewrite. The first leaves the same dependencies between callers. The other options widen the review and increase the chance of accidental behavioral changes before there is evidence that the extra architecture pays off.

## Risks / Trade-offs

- Changing nesting or statement order can change error precedence, retries, or terminal races. Move one operation at a time and verify it through local D1 before making internal simplifications.
- Abstracting every controller, mutation, or ViewModel produces small wrappers with a larger interface. Keep behavior where it belongs and introduce types or injected collaborators only where callers gain a simpler contract.
- Background reads can make current state look fresher while leaving an older form open. Keep forms and pending point actions local to their flows and verify them separately from saved state.
- A later live-update change may add versioned snapshots. Keep the refactor compatible with that direction without adding revisions, new HTTP fields, or transport placeholders today.

## References

- [TanStack Query invalidation](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation)
- [TanStack Query cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)
- [Cloudflare D1 batch behavior](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [SQLite change counting](https://www.sqlite.org/c3ref/changes.html)
