# Tasks

## 1. NestJS and D1

- [x] 1.1 Enforce starter participation and roster membership. Verify rejected creation produces no game, revision or invitation in isolated D1.
- [x] 1.2 Use the game creator for scoring and rematch checks in the service and DAO. Test the organizer, opponent and independent competition organizer, including retry and concurrent closure.

## 2. Web and Android phone

- [ ] 2.1 Update React game setup and scoreboard controls. Verify two-member, larger roster and spectator views and run the web build.
- [ ] 2.2 Update Compose setup and role checks. Verify selecting an opponent, scoring, rematch availability and independent abandonment eligibility. Run mobile assembly and lint.

## 3. Cross-client verification

- [ ] 3.1 Start and finish a game on phone under a different competition organizer. Create its rematch on web as the game organizer, verify the linked game opens at zero and confirm denied direct calls leave the source result intact.
