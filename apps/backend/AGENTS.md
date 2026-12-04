# Backend development

Start with the relevant capability in [OpenSpec](../../openspec/specs) and check for an active change. Find the owning NestJS module under `src/`.

- Put route declarations, request DTOs, verified identity extraction, and response mapping in the feature's `http/` directory. Keep each controller in its own file. Import decorated DTO classes as runtime values so Nest can validate incoming bodies.
- Put workflows and authorization in a feature service. Inject the feature DAO for D1 reads and writes. Keep SQL, row types, and ordered batches inside `persistence/`. Expose operations named for what they do, such as recording a point or closing a competition.
- Keep each private gateway client in its own file under `src/infrastructure/`. Inject the shared database provider into DAOs and export only the feature providers other modules use. Read [ARCHITECTURE.md](../../ARCHITECTURE.md) before changing persistence or forwarding live revisions.

For scoring, follow the [point route](src/competitions/http/competitions.controller.ts) through the [competition service](src/competitions/competitions.service.ts) to the [competition DAO](src/competitions/persistence/competitions.dao.ts). Keep the action insert adjacent to its dependent score update so SQLite `changes()` still identifies a new action. Verify authorization, retries, and concurrent closure in the [local D1 integration suite](../../deploy/database.test.js).

Run `npm test` from the repository root for NestJS, D1, and Worker integration. Run `npm run check` for the full repository checks.
