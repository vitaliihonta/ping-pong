# Design

## Context

The paired watch already receives game snapshots and sends authenticated scoring actions through the Android phone. NestJS owns game authorization and writes. Its container reaches D1 and R2 through private Worker gateways with internet egress disabled. Use the same boundary for speech transcription.

## Goals / Non-Goals

Keep one game-level activation across rally breaks. Use Whisper as the sole recognizer with live score writes and a preview that exercises the same capture and transcription path. Keep audio out of storage and scoring history.

## Decisions

**Wear OS capture.** Use `AudioRecord` while visibly armed. Start capture directly from the game actions and keep the watch awake while armed. Both clients buffer a short lead-in and wait for one second of quiet to preserve a spoken name followed by a pause and “one”. Trim the excess trailing silence before encoding. Clips are mono 16 kHz PCM WAV, capped at six seconds. Drop overlong or incomplete clips. Release the microphone on lock, exit, disarm, or connection loss. [Android audio capture](https://developer.android.com/media/platform/sharing-audio-input)

**Web capture.** Add voice controls to the organizer's scoreboard. Capture microphone audio with `getUserMedia` and an `AudioWorklet` in a secure context. Detect and segment speech locally with the same clip format and bounds as Wear OS. The web client sends clips and control requests directly to the shared API using its existing browser session. Stop microphone tracks and discard pending results when the scoreboard is hidden, the game or viewer changes, or the organizer disarms. Refresh the viewer-scoped competition query after a save. [Browser microphone](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)

**Watch-to-phone transport.** Use a Wear OS Data Layer channel for bounded audio clips and messages for control and results. Each clip carries its utterance ID, armed session ID, competition and game, and the score history version seen when captured. The phone pins the watch node and its signed-in application session, then forwards the clip to an authenticated NestJS endpoint. Cancel outstanding work when the session changes and discard audio when a connection drops. [Wear OS Data Layer](https://developer.android.com/training/wearables/data/client-types)

**Cloud transcription and command interpretation.** Check the organizer, game and clip limits before inference. The private speech gateway forwards the WAV and saved player names over a Worker service binding to `ping-pong-whisper`. Its standalone Whisper container detects the language automatically. Deployments select `small` by default and can select `base` for comparison. If the service is unavailable, the voice request fails. Gemma 4 on Workers AI receives the transcript and both roster names and IDs, then returns JSON with `command` and `playerId`. The gateway checks the response shape, the allowed command and the point recipient's roster membership. NestJS rechecks the ID against the active game and enforces scoring and history rules. The interpreter is prompted to ignore bare names, ambiguous speech, malformed text, and spoken redo. Preview shows the transient transcript and resulting intent. [whisper.cpp](https://github.com/ggml-org/whisper.cpp) · [Gemma 4](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)

**Prepare and save.** Transcription prepares a short-lived action tied to the authenticated caller, game, armed session and utterance ID. Each client automatically requests the save only if the result returns to the same armed live session. Preview never prepares an action that can be saved. This extra control round trip closes the gap where a transcript arrives after disarm or a game change. NestJS rechecks authorization and eligibility on save. For voice undo, compare the history version from capture with the latest eligible point. Reuse the utterance ID as the existing scoring action ID so a lost acknowledgement cannot duplicate the write. Use the existing revision publication. Web shows the confirmation and Wear OS vibrates after a saved result. A disarm that occurs after a save request has been accepted leaves that already-submitted action to resolve normally.

## Risks / Trade-offs

- Quiet speech and noisy rallies can clip short commands or trigger excess uploads. Preview shows capture and upload state, the final transcript, and the matched action. Measure misses, false awards, phrase-to-save latency, and battery use with the wrist down. Tune the speech detector and clip window from those trials.
- “Anna won” and “Anna one” sound alike. Compare both command orders with realistic background conversation and verify that uncertain interpretations leave the score alone.
- Clip audio stays in memory during capture and processing and is sent only to the private Whisper service. Avoid logging request bodies or transcripts. The watch clears preview text when the session ends. Bound in-flight clips and timeouts so network stalls cannot accumulate old commands.

## Migration Plan

Deploy the private Whisper service before the Worker serving the authenticated API and web. Distribute the matching phone and watch APKs after the app supports the shared voice API. Keep the audio relay separate from the existing watch scoreboard protocol so mixed versions can still score manually. D1 continues to store the ordinary point and correction history. Prepared actions and clips are transient, so the change requires no schema migration.
