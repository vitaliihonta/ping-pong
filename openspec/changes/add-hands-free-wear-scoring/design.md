# Design

## Context

The paired watch already receives game snapshots and sends authenticated scoring actions through the Android phone. NestJS owns game authorization and writes. Its container reaches D1 and R2 through private Worker gateways with internet egress disabled. Use the same boundary for speech transcription.

## Goals / Non-Goals

Keep one game-level activation across rally breaks. Use Whisper as the sole recognizer with live score writes and a preview that exercises the same capture and transcription path. Keep audio out of storage and scoring history.

## Decisions

**Wear OS capture.** Replace `SpeechRecognizer`, its service discovery, and the recognizer selector. Use `AudioRecord` while visibly armed. Local voice activity detection only finds the start and end of speech. Buffer a short lead-in so commands such as “Point for V” retain their first syllable. Start with mono 16 kHz PCM in WAV clips capped at six seconds, with a matching byte limit. Drop overlong or incomplete clips. Start capture from the visible scoreboard, support wrist-down play, and release the microphone on lock, exit, disarm, or connection loss. Exercise ambient and keep-screen-awake behavior on a physical watch. [Android audio capture](https://developer.android.com/media/platform/sharing-audio-input)

**Web capture.** Add voice controls to the organizer's scoreboard. Capture microphone audio with `getUserMedia` and an `AudioWorklet` in a secure context. Detect and segment speech locally with the same clip format and bounds as Wear OS. The web client sends clips and control requests directly to the shared API using its existing browser session. Stop microphone tracks and discard pending results when the scoreboard is hidden, the game or viewer changes, or the organizer disarms. Refresh the viewer-scoped competition query after a save. [Browser microphone](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)

**Watch-to-phone transport.** Use a Wear OS Data Layer channel for bounded audio clips and messages for control and results. Each clip carries its utterance ID, armed session ID, competition and game, language, and the score history version seen when captured. The phone pins the watch node and its signed-in application session, then forwards the clip to an authenticated NestJS endpoint. Cancel outstanding work when the session changes and discard audio when a connection drops. [Wear OS Data Layer](https://developer.android.com/training/wearables/data/client-types)

**Cloud transcription and command matching.** Check the organizer, game, language, and clip limits before inference. A private speech gateway calls `@cf/openai/whisper-large-v3-turbo` through the Worker's `AI` binding with the configured language (`en`, `uk`, or `cs`) and the transcription task. Treat each clip independently. NestJS normalizes the final text and resolves only a full point-first, name-first, undo, or redo command against the two saved player IDs and their configured aliases. Keep the optional “Ping Pong” prefix available for the trial. A distinct alias `V` is valid in “Point for V”. Reject `.4 V` and other incomplete phrases. Preview returns transient text and the match result through the same endpoint. [Cloudflare model](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/) · [Workers AI binding](https://developers.cloudflare.com/workers-ai/configuration/bindings/)

**Prepare and save.** Transcription prepares a short-lived action tied to the authenticated caller, game, armed session and utterance ID. Each client automatically requests the save only if the result returns to the same armed live session. Preview never prepares an action that can be saved. This extra control round trip closes the gap where a transcript arrives after disarm or a game change. NestJS rechecks authorization and eligibility on save. For corrections, compare the history version from capture with the current undo or redo target. Reuse the utterance ID as the existing scoring action ID so a lost acknowledgement cannot duplicate the write. Use the existing revision publication. Web shows the confirmation and Wear OS vibrates after a saved result. A disarm that occurs after a save request has been accepted leaves that already-submitted action to resolve normally.

## Risks / Trade-offs

- Quiet speech and noisy rallies can clip short aliases or trigger excess uploads. Preview shows capture and upload state, the final transcript, and the matched action. Measure misses, false awards, phrase-to-save latency, and battery use with the wrist down. Tune the speech detector and clip window from those trials.
- “Anna won” and “Anna one” sound alike. Compare both command orders with realistic background conversation and test the optional “Ping Pong” prefix.
- Clip audio stays in memory during capture and processing. Avoid logging request bodies or transcripts and use the Workers AI model's documented zero data retention. The watch clears preview text when the session ends. Bound in-flight clips and timeouts so network stalls cannot accumulate old commands.

## Migration Plan

Ship web with the authenticated API and private AI gateway. Distribute the matching phone and watch APKs after that deployment. Keep the audio relay separate from the existing watch scoreboard protocol so mixed versions can still score manually. D1 continues to store the ordinary point and correction history. Prepared actions and clips are transient, so the change requires no schema migration.
