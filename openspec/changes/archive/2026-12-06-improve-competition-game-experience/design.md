# Design

## Context

Competition writes commit a D1 revision. The Worker sends a revision hint, and the web and Android clients fetch the saved competition snapshot. Competition subscriptions exist only while viewing the relevant competition. Each web scoreboard has a competition and game route, and Android keeps the selected game in the shared competition state holder.

## Goals and boundaries

Use the competition snapshot for rematch navigation and a recipient-scoped API for invitations. This release shows notifications in the open web and Android apps and catches up on return. A paired watch can hand off an invitation to the phone. Background push delivery and separate rematch invitations are follow-up decisions.

## Decisions

### Persist rematch provenance

Add a nullable source game ID and a creation revision for new rematches. The NestJS competition DAO saves both with the game and revision in one D1 batch through the private database gateway. Legacy games keep empty provenance. Return the new fields additively in competition snapshots. A pairing can recur in unrelated games, so matching player names or IDs alone cannot identify a rematch.

On web, reconcile from the shared competition query and route selection. On Android, reconcile in the competition state holder. For each scoreboard visit, use the first fresh snapshot as the baseline. A subsequent accepted snapshot can navigate only a signed-in participant still viewing the source game, and only to a direct rematch committed after that baseline. If several direct rematches arrived while disconnected, choose the newest by saved creation revision. Reconnect and foreground recovery keep the baseline while the same scoreboard is selected. Returning deliberately to an older scoreboard starts a new visit and refreshes the baseline before automatic navigation is enabled.

### Save recipient-specific invitations

Create one invitation per selected recipient other than the creator in the normal game-creation D1 batch. Use a unique game-and-recipient key. Keep the invitation's identifier, recipient, game, and pending or acknowledged state. Game creation, invitations, and the competition revision commit together. Existing games do not produce invitations on migration.

Add a session-authenticated, bounded pending list and an idempotent acknowledgment endpoint under `/api/game-invitations`. NestJS derives the recipient from the authenticated player and includes the recipient in every invitation lookup and update. The list supplies the invitation ID and saved competition and game IDs with enough context for the notice. The scoreboard request still uses its ordinary authorization. Acknowledge after the destination loads or when the player dismisses the notice. A failed open remains retryable.

### Present invitations from the signed-in app shell

Use viewer-scoped TanStack Query state on web and an invitation repository and state holder on Android. Fetch on sign-in and foreground resume, then use a bounded foreground poll. Android polls every 5 seconds and web every 15 seconds to keep invitation notices responsive. Pause while hidden or signed out. Render one pending notice at a time with an accessible **Open game** button and a dismiss action. Preserve a visible notice across route changes and use its ID to deduplicate refreshes. Clear the cache and any in-flight results on account change. The app-wide list reaches recipients who are viewing a different competition and avoids opening a subscription for every competition.

Use the existing web scoreboard route and Android competition navigation. Keep the Wear OS handoff on the paired Data Layer. Mirror a pending invitation reference and expose **Open on phone**. The phone resolves the ID against its current signed-in account and returns a success or unavailable status. If the phone app is in front, navigate there. Otherwise offer the existing invitation action on the phone when it resumes, or use an actionable phone notification for the user-initiated handoff if permission is available. Clear mirrored state on acknowledgment, account change, and disconnect. The watch carries no API credential and displays a generic invitation until the phone can confirm it.

### Compose the single name suggestion locally

Use the current roster ordering and platform-local date format. Show the matchup for two selected players and the existing roster summary for three or more. Apply text only when the user presses the visible secondary button. Keep the name field editable and reuse the existing creation request.

## Risks and mitigations

- **Navigation races.** Check the active game and viewer again before applying a transition. Ignore old snapshots and deduplicate by the saved rematch ID.
- **Polling load.** Use one bounded query per active app, reuse query state across routes, and use the indexed pending list.
- **Watch delivery fails.** Keep the invitation pending for the phone and show the handoff outcome on the watch.

## Migration plan

Apply the additive D1 migration before releasing NestJS. Release the API and Worker before the native clients, then verify web, Android, and Wear OS against the same staging data. Existing clients can ignore extra snapshot fields. Roll back application code with the additive schema in place.
