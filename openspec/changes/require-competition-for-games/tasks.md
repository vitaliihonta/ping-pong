# Tasks

## 1. D1 and NestJS API

- [ ] 1.1 Add a D1 migration to backfill existing competition names, enforce the required name, and drop the standalone games table.
- [ ] 1.2 Update competition request validation, Kysely persistence, and create, list, and detail response types.
- [ ] 1.3 Remove the standalone controller and its dedicated queries, DTOs, and table types.
- [ ] 1.4 Verify with local D1 fixtures that migration deletes standalone games and preserves players, open and ended competitions, rosters, game states, scores, and point actions. Exercise invalid names, retired endpoints, and invalid competition IDs.

## 2. Web

- [ ] 2.1 Update competition models, creation form, list, and detail to collect and display names and surface validation failures.
- [ ] 2.2 Remove standalone game screens and API calls. Update navigation and route old game links and the default route to competitions.

## 3. Android phone

- [ ] 3.1 Update competition request serialization, response parsing, and Compose screens to collect and display names and surface validation failures.
- [ ] 3.2 Remove standalone game entry points, screens, and API calls. Open competitions from the signed-in home flow.

## 4. End-to-end verification

- [ ] 4.1 Against the upgraded API, create a named competition on web and verify it on Android phone. Create another competition on Android phone and verify it on web.
- [ ] 4.2 Create, score, and rematch a competition game across clients, verify its saved result, and confirm the paired Wear OS flow still works.
