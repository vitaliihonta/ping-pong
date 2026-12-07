# Tasks

## 1. Backend and Cloudflare Worker

- [x] 1.1 Verify the private Workers AI gateway with mocked automatic-language Whisper transcription, roster-scoped intent interpretation and natural undo.
- [x] 1.2 Verify authenticated point and undo preparation, rejection of malformed transcripts, preview isolation, organizer authorization, stale corrections and idempotent saves.

## 2. Web scoreboard

- [x] 2.1 Verify browser microphone capture holds a short intra-command pause and emits the same bounded clips.
- [x] 2.2 Replace per-game settings with direct arm and preview controls. Verify the web type check, production bundle, and existing competition query refresh.

## 3. Android phone and Wear OS

- [x] 3.1 Relay bounded audio and scoring requests through the Android phone's authenticated application session. Verify the phone compiles and the relay preserves utterance, game and session identity.
- [x] 3.2 Start voice directly from game actions and hold one second of quiet before sending. Verify release assembly and lint on Android.

## 4. Owner acceptance trials

- [x] 4.1 In browser preview and live scoring, switch among English, Ukrainian and Czech without rearming. Verify a pause before “one”, natural cancellation, ignored spoken redo, disarming while a transcript is pending, and unchanged manual controls.
- [x] 4.2 On paired Android and Wear OS devices, exercise scoring in all three languages with the wrist down. Verify the pause and cancellation cases, manual `+1` and redo, missed and false awards, save latency, battery use, disconnect recovery and agreement across scoreboards.
