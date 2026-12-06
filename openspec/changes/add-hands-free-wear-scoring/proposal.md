# Proposal

## Why

A player holding a paddle should be able to record successive rallies without operating the watch after each point. The native recognizer failed in the first watch trial, where “Point for V” came back as `.4 V`.

## What Changes

- Arm voice once per game on Wear OS or the web scoreboard and recognize both point-first and name-first commands in English, Ukrainian and Czech.
- Replace native recognition and the recognizer selector with Whisper on Cloudflare Workers AI. Capture short speech clips on the watch and forward them through the signed-in phone.
- Resolve complete commands against the active game in NestJS. Reuse the saved score and correction rules and acknowledge committed changes on the watch.
- Let the web scoreboard capture clips directly from the browser microphone. Show capture, transcription and command matching in preview on both clients.

## Capabilities

### New Capabilities

- `wear-voice-scoring` covers spoken commands and feedback during play.

### Modified Capabilities

## Impact

Wear OS and web own local microphone capture and the armed session. The Android phone relays watch audio and requests through the player's application session. The NestJS container transcribes clips through a private Cloudflare Worker binding and writes validated actions through the existing scoring service. All scoreboards continue to consume saved competition revisions.
