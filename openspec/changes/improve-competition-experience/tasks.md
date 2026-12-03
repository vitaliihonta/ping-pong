# Tasks

## 1. Deployment and storage

- [ ] 1.1 Bind the private R2 bucket to the Worker and register the container-only avatar hostname with its gateway entrypoint. Verify binary GET, PUT, and DELETE through the intercept with container internet access disabled, and verify the gateway has no public route.
- [x] 1.2 Add versioned D1 migrations for nullable game end times and avatar references. Verify migration of existing rows, abandonment backfill, and preservation of historical scores and profiles.

## 2. NestJS API

- [x] 2.1 Return creation and end timestamps and record terminal timestamps atomically for winning points and competition closure. Verify retries preserve the timestamp and rematches start fresh.
- [x] 2.2 Add organizer-only game abandonment. Verify permission checks, game isolation, repeat requests, and races with scoring and competition closure.
- [x] 2.3 Add authenticated avatar upload, replacement, removal, and read operations, with validated normalized thumbnails and versioned references in profile, directory, and roster responses. Verify access, invalid images, concurrent edits, failure recovery, and orphan cleanup against local D1 and R2 bindings.

## 3. Uchiha design system and web

- [x] 3.1 Define the shared Uchiha token source and generate CSS and Kotlin outputs. Add a repository check that verifies both outputs match the source.

- [x] 3.2 Apply the generated Uchiha tokens through Tailwind, app header, white cards, status badges, avatar fallback, score panel tints, and website branding. Verify the Uchiha treatment on desktop and iPhone-width layouts.
- [x] 3.3 Add photo selection and removal to the signed-in profile. Verify replacement, failed upload, and initials after removal.
- [x] 3.4 Open the scoreboard after game creation. Add the count-up timer, organizer abandonment confirmation, and winner halo with reduced-motion treatment. Verify tie, final point, abandoned state, reload, and rematch.

## 4. Android

- [ ] 4.1 Map the generated Uchiha tokens into Compose theme and status roles and apply the approved competition and scoreboard presentation, including photo display with initials fallback. Verify on a phone emulator at standard and larger text sizes.
- [ ] 4.2 Add profile photo selection and removal using the authenticated API. Verify saved avatars survive relaunch.
- [ ] 4.3 Open the scoreboard after game creation and add timer, abandonment confirmation, and winner treatment. Verify scoring, rematch, and animations-disabled behavior on an emulator.
- [ ] 4.4 Install mobile and Wear OS launcher assets. Verify icon masking and launch on both targets and confirm the existing pairing flow works.

## 5. Cross-client verification

- [ ] 5.1 Upload and replace an avatar on one client and verify it after refresh on the other. Remove it and verify initials on both.
- [ ] 5.2 Create two games on one client, open both on the other, finish one and abandon the other as organizer. Verify saved scores, elapsed times, competition status, and a fresh rematch timer across both clients.
