# Design

## Context

Players choose a display name during registration. The web and Android phone already expose the signed-in profile in the directory. Competition reads join the current player rows, and the phone builds watch scoreboard snapshots from those reads. Voice scoring looks up the two active players for each eligible clip and passes their IDs and display names to the private speech gateway, which gives Gemma the roster and Whisper transcript as JSON.

## Goals / Non-Goals

Keep the profile in D1 as the source for every client and use the latest saved names when constructing each prompt. The alias acceptance pass uses manual preview and live scoring checks. Model accuracy measurement and comparative trials can follow separately.

## Decisions

### Profile writes and persistence

Add `POST /api/me/profile` to the NestJS players module. It fits the existing Worker route allowlist and browser origin checks. Accept a JSON object with `displayName`, `aliases`, or both. An omitted field retains its saved value, and `aliases: []` clears the list. Derive the target from the verified application session and require a registered profile. Reject unexpected fields, including any client-supplied player ID. Return `{ player }` using the private profile shape with the saved aliases. Keep aliases in owner profile reads and the private voice pipeline.

Trim whitespace and require a nonblank display name. Cap edited names at the gateway's existing 160 UTF-16 code-unit limit and aliases at 40 code units each to bound the encoded roster. Accept up to five nonblank aliases. Reject duplicate aliases within one profile after trimming, Unicode normalization, and case folding. Preserve the submitted spelling after trimming. Players can share display names or aliases across profiles, so a voice command must still distinguish the two active players.

Add a JSON text column with an empty-array default to `players` through a versioned D1 migration. A player's alias list is read and replaced as a unit, so storing it on the profile row lets the DAO save the submitted fields atomically and return the updated row. Keep authorization in NestJS. The player DAO compiles parameterized Kysely statements and the existing private Worker intercept executes them against D1. Voice reads project aliases internally for the game participants. Public player representations continue to expose display names.

### Web and Android phone

Put the editor alongside the current profile on the web Players page and in the Android phone directory. Use a dedicated endpoint client in the web player entity and the phone player repository. Save only changed fields so a web rename and a phone alias edit can both succeed. Bind each save and its response to the submitting account, show validation and transport errors, and retain the draft on failure. On success, update the web current-player query and Android session state from the response, then refresh affected directory and competition reads.

### Scoreboard refresh

Use the normal refresh or reopen behavior for other viewers. The phone sends the current names to Wear OS in its existing scoreboard snapshot. A profile save keeps the game revision, so a refreshed snapshot can carry a new name at the same revision.

### Gemma roster context

In the authorized voice preparation path, read the two game participants' current names and aliases from D1 for each clip. Extend `X-Voice-Players` in `SpeechClient` and `deploy/speech-gateway.js` to carry `{ id, name, aliases }` per player. Validate the roster shape and alias bounds at the Worker and set an encoded size limit that fits two fully populated multilingual profiles. Treat missing aliases in the earlier payload shape as an empty list. Keep Whisper's display-name context and put the structured alias lists in Gemma's existing JSON roster alongside the transcript. The system prompt treats roster strings as data and directs Gemma to return `none` when a spoken reference could identify both players. Update the current equal-display-name check so a distinct alias can identify either player even if their display names match. Check the response shape and allowed command at the gateway, and recheck the selected ID and game eligibility in NestJS. The preview and save flow continues to use player IDs.

## Risks / Trade-offs

- Simultaneous edits to different fields can merge. Saves to the same field use the last committed value. Refresh the editor from the server after a successful save or an uncertain result.
- Unicode names can take more bytes once encoded for the gateway. Verify the largest supported payload with English, Ukrainian, and Czech data and ensure previously saved long display names still work with the existing voice name bounds.
- Players can choose names that sound alike. When Gemma cannot identify a single player, preview reports the uncertainty and live scoring leaves the score alone.

## Migration Plan

Apply the additive D1 migration locally and to the deployment target before releasing the updated NestJS container and speech gateway. Deploy the web with the API, then distribute the updated Android phone build. If the application rolls back, keep the additive column so saved aliases are available on redeployment. Sync or archive the base `add-hands-free-wear-scoring` spec before this follow-up delta.
