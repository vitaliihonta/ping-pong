# Design

## Context

The Android phone applies the same switch-hands intervals as the web scoreboard. The paired watch receives authorized snapshots and may also capture audio for voice scoring.

## Goals / Non-Goals

**Goals**

- Play a brief cue from a newly observed, saved score without sending captured cue audio for voice scoring.

**Non-Goals**

- Per-game reminder settings, new backend data, and new audio behavior on web or phone are outside this change.

## Decisions

1. Reuse one Android reminder rule in the phone scoreboard and phone-to-watch bridge. Add an optional `switchHands` boolean to the existing watch snapshot. The phone derives it from the saved game status, target, and combined points. Older peers can omit or ignore the field.
2. Detect a forward boundary in the Wear OS state holder when it accepts a newer saved snapshot. Use the first read and a reconnect as baselines, and track the last announced total for that selected view. This works when another device saves the point and does not rely on who tapped a control.
3. Speak the fixed phrase through a local Android text-to-speech voice at the watch's normal media volume. Use a short vibration if speech is unavailable. Stop speech when the selection or connection changes or the app leaves the foreground. Suppress microphone frames during playback and briefly afterward so the watch cannot interpret its own cue.

## Risks / Trade-offs

- Installed offline voices vary by watch. An unready engine or unavailable voice uses the vibration fallback and does not queue a delayed spoken cue.
- Polling can skip intermediate scores. Use the latest saved boundary and avoid replaying a series of stale reminders.
