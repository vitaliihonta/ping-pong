# Proposal

## Why

A player holding a paddle should be able to record successive rallies without operating the watch after each point. The native recognizer failed in the first watch trial, where “Point for V” came back as `.4 V`.

## What Changes

- Arm voice directly from the Wear OS game actions or the web scoreboard. Detect English, Ukrainian or Czech automatically and wait through short pauses within a command.
- Replace native recognition and the recognizer selector with Whisper in a private Cloudflare container. Capture short speech clips on the watch and forward them through the signed-in phone.
- Interpret natural scoring and undo commands using the two players' profile names. Leave redo on manual controls and defer spoken aliases to the player profile feature.
- Let the web scoreboard capture clips directly from the browser microphone. Show capture, transcription and command matching in preview on both clients.

## Capabilities

### New Capabilities

- `wear-voice-scoring` covers spoken commands and feedback during play.

### Modified Capabilities

## Impact

Wear OS and web own local microphone capture and the armed session. The Android phone relays watch audio and requests through the player's application session. The NestJS container sends clips through the app Worker to the private Whisper service and writes validated actions through the existing scoring service. Gemma on Workers AI interprets the returned transcript. All scoreboards continue to consume saved competition revisions.
