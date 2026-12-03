# Tasks

## 1. Worker and D1

- [x] 1.1 Configure private access for both trial emails and verify approved web sign-in, unapproved access denial, and rejection of forged identity headers.
- [x] 1.2 Enable Cloudflare Access Managed OAuth on private staging and prove Android authorization code sign-in with PKCE and an RFC 8707 resource indicator. Verify that a bearer request reaches the API with the same verified email as Safari and that missing or expired credentials are denied. Document the staging setup without storing tester emails or tokens in the repo.
- [x] 1.3 Add and apply D1 migrations for player profiles and games. Verify identity uniqueness and participant references with isolated Miniflare tests.
- [x] 1.4 Implement Kysely operations in NestJS and a private Worker query transport to D1. Verify the container connects to D1 in staging with internet egress disabled and that concurrent close attempts preserve the first saved result.

## 2. NestJS API

- [ ] 2.1 Implement current-player lookup, registration, and the directory. Test access checks, repeat registration, UUID player IDs, mismatched email rejection, verified email on the player's own profile, and omission of contact details from shared responses.
- [ ] 2.2 Implement game creation and shared list and detail reads. Verify invalid participants are rejected and a third registered test identity can read a game.
- [ ] 2.3 Implement creator-only closure with request validation. Test participant score mapping, invalid scores, unauthorized closure, and repeated closure.

## 3. Web

- [ ] 3.1 Add registration, the directory, and game list and detail views. Verify the app routes a newly authenticated account to registration and loads both testers after registration.
- [ ] 3.2 Add game creation and closure forms. Verify successful saves refresh the views and recoverable errors preserve the form input.

- [ ] 3.3 Verify sign-in, registration, directory browsing, and game forms in Safari on iPhone. Check that controls and both score fields remain usable at phone widths with the on-screen keyboard open.

## 4. Android

- [ ] 4.1 Add Compose sign-in, registration, and directory views. Verify a returning account loads its existing profile on Android.
- [ ] 4.2 Add game browsing, creation, and closure. Verify the owner can save both scores and another player sees the closed result.

## 5. Cross-app verification

- [ ] 5.1 Register the Android tester in the native Android app and the iPhone tester in Safari, then verify both profiles on both clients.
- [ ] 5.2 Have the Android tester start a game with the iPhone tester. Verify the iPhone tester sees the open game in the web app and cannot close it.
- [ ] 5.3 Have the Android tester close the game with both final scores. Refresh both clients and verify the same closed result. Verify the web app can also create and close a game owned by its signed-in player.
