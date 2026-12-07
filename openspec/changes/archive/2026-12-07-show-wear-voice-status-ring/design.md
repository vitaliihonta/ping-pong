# Design

## Context

`WatchAudioCapture` emits readiness, speech detection, discarded clips, and complete clips. `WatchVoiceState` turns these signals and the request lifecycle into status text. The points page in `WatchScoreboard` renders that text over the scores.

## Goals / Non-Goals

**Goals**

- Give the points page one reliable indicator driven by capture and request state.
- Keep microphone consent, preview output, and recovery messages accessible.

**Non-Goals**

- Audio detection, voice command interpretation, and the watch-to-phone protocol stay outside this change.

## Decisions

1. Model the ring as a view of typed state in `WatchVoiceState`. Readiness maps to listening, speech detection to recording, and a pending transcription or score save to waiting. Waiting takes precedence over new capture events. On a completed or discarded clip, return to listening when ready. Clear the ring on session stop or loss of eligibility. Text remains separate so an error or preview label cannot change the ring.
2. Draw an inset ring around the Wear OS points page without intercepting taps or vertical swipes. Use shared Uchiha tokens with sufficient contrast over both score panels. Use a distinct static treatment for each state, such as a dashed, solid, or segmented stroke, and expose its state through Compose semantics. Keep preview output, permission prompts, and actionable errors on the actions page. Leave confirmed-save haptics in place.

## Risks / Trade-offs

- Speech detection can fire during processing. Derive waiting from the in-flight request and clear it only when that request completes or the active session stops.
- Round-edge clipping can obscure the ring. Verify the inset and touch targets on small round screens and check the static treatments with motion disabled.
