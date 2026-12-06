# Tasks

## 1. Backend and Cloudflare Worker

- [ ] 1.1 Add the private Workers AI gateway with bounded WAV input and fixed Whisper transcription. Verify the input, language, and failure handling with a mocked AI binding.
- [ ] 1.2 Add authenticated voice prepare and save endpoints. Verify complete command matching, player aliases including `V`, rejection of `.4 V`, preview isolation, organizer authorization, stale corrections and idempotent saves with a stub transcript.

## 2. Web scoreboard

- [ ] 2.1 Add browser microphone capture and local clip segmentation, scoped to an armed scoreboard. Verify the web type check and production bundle.
- [ ] 2.2 Add preview and live voice controls using the shared API, including player aliases and late-result rejection. Verify request mapping and that saved results refresh the existing competition query.

## 3. Android phone and Wear OS

- [ ] 3.1 Relay bounded audio and scoring requests through the Android phone's authenticated application session. Verify the phone compiles and the relay preserves utterance, game and session identity.
- [ ] 3.2 Replace Wear OS native recognition with armed microphone capture and Whisper preview, live scoring and saved haptics. Verify obsolete recognition service wiring is removed, run Android release assembly and lint.

## 4. Owner acceptance trials

- [ ] 4.1 In the browser, try preview first and then live scoring in English, Ukrainian and Czech. Verify both command forms, “Point for V”, undo/redo, disarming while a transcript is pending, and unchanged manual controls.
- [ ] 4.2 On paired Android and Wear OS devices, play a full game per language with the wrist down. Verify both command forms, undo/redo, manual `+1`, missed and false awards during background conversation, save latency, battery use, disconnect recovery and agreement across scoreboards.
