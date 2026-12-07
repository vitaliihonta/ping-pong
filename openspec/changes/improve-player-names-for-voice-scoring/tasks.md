# Tasks

## 1. NestJS and D1

- [ ] 1.1 Add the alias column and owner profile response mapping. Verify in isolated D1 that profiles created before the migration read with an empty list and public player responses omit aliases.
- [ ] 1.2 Implement `POST /api/me/profile` through the players module. Verify that only the authenticated owner can save, that omitted fields are preserved, and that blank names, invalid aliases, and a sixth alias are rejected without changing the saved profile.

## 2. NestJS voice scoring and Cloudflare Worker

- [ ] 2.1 Read current aliases for the two active players and pass them through `SpeechClient` to Gemma. Use the existing mocked voice gateway checks to verify the prompt data, maximum encoded roster size, unchanged Whisper context, and command and player ID validation. Run `npm run check` from the repository root.

## 3. Web

- [ ] 3.1 Add the profile editor to Players and refresh the profile, directory, and competition queries after a save. Verify add, edit, remove, and validation feedback at desktop and mobile widths. Run the web workspace type check and production build.

## 4. Android phone

- [ ] 4.1 Add the editor to the directory and reconcile saves through session state. Verify that renames and aliases survive reopening and that a rejected save preserves the current profile and draft. Run `:mobile:assembleDebug` and `:mobile:lintDebug`.

## 5. Cross-platform manual acceptance

- [ ] 5.1 Rename from web and Android phone in turn. After each save, verify the new name appears on both clients and on the Wear OS scoreboard after refresh. Verify the existing game retains its player IDs, score, and history.
- [ ] 5.2 Save aliases on web and confirm they appear in the phone editor. On web and Wear OS, manually try a unique spoken alias in preview and live scoring, then try a bare alias and a name shared by both players. Change or remove the alias on the phone and verify the next clip uses the saved profile while voice stays armed.
