# Tasks

## 1. NestJS and D1

- [x] 1.1 Set up feature modules and move health controllers, shared D1 execution, and private gateway clients into their own files. Update direct imports in the existing integration harness and run `npm test` to verify Nest bootstrapping, health responses, and the private transport.
- [ ] 1.2 Separate player, avatar, and friendship HTTP handling, workflows, and persistence. Verify registration and private fields, crossed or retried friendship actions, recipient-only acceptance, and avatar replacement failure through the existing API and local gateway checks.
- [ ] 1.3 Move competition persistence behind named DAO operations. Verify ordered writes, point retry idempotency, organizer checks, concurrent terminal transitions, and committed revision delivery through the local D1 and live-event suites.
- [ ] 1.4 Write `apps/backend/AGENTS.md` and update backend architecture references where file ownership moved. Trace its example from controller through service and DAO to the existing integration test.

## 2. React dashboard

- [ ] 2.1 Split entity endpoint clients from TanStack Query options and organize competition route UI and model files in their owning slices. Verify type checks, registered navigation, registration, directory and friendships, and the development prototype entry point.
- [ ] 2.2 Move live account and competition coordination into the competition page model and keep shared cache reconciliation in the competition entity. Verify that detail and scoreboard share saved results, route changes cancel obsolete reads, and reconnect or an older hint cannot roll back a score or change the selected game.
- [ ] 2.3 Write `apps/web/AGENTS.md` and verify its example leads from a rendered route to the query configuration and endpoint client. Include the repository token generation check if generated paths move.

## 3. Android phone and Wear OS

- [ ] 3.1 Move phone code into app, UI, and data packages. Split player and competition clients from shared transport, keep OAuth and event streaming in dedicated files, and expose data through repositories. Verify the phone build, Activity launch, OAuth callback route, and API error handling.
- [ ] 3.2 Extract session and directory state from `PingPongModel`. Verify account restoration, registration, directory and friendship updates, avatar replacement, and clearing account-scoped state on sign-in expiry.
- [ ] 3.3 Extract the competition state holder shared by detail and scoreboard, and connect it to screen actions and lifecycle through the app shell. On the phone verify navigation during requests, foreground and reconnect reconciliation, a lost point response retried with the same action ID, and preservation of the active game and saved score.
- [ ] 3.4 Write `apps/android/AGENTS.md` with a phone example that traces an action from Compose to a state holder and repository. Verify direct Gradle commands from `apps/android` with `./gradlew :mobile:assembleDebug :mobile:lintDebug :wear:assembleDebug` and check generated theme paths using the root token check.

## 4. Repository guidance

- [ ] 4.1 Update root `AGENTS.md` to route backend, web, and Android work to their workspace guides while retaining shared commands and the OpenSpec entry point. Follow each link from a sample task to the relevant ownership example and verification command. Check references against the finished tree.

## 5. Cross-app verification

- [ ] 5.1 Run `npm run check`. With the web and Android phone signed in to the same API environment, create or open a competition, score and end or abandon a game on one client, and verify the other reconciles to the same saved result without switching its selected scoreboard. Repeat after backgrounding or disconnecting the observer and verify the saved result after reload.
