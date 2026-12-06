# Tasks

## 1. Wear OS feasibility trial

- [ ] 1.1 Build an isolated native listening trial. Record watch model, OS, provider, available languages and connectivity. Exercise a full game in each language with one activation, realistic rally pauses and wrist lowered.
- [ ] 1.2 Test both command orders with both players, names with inflection, duplicates and background conversations including “Anna won”. Record missed and false awards, repeated activations, latency and battery change. Review evidence before enabling the integrated mode.

## 2. Wear OS commands

- [x] 2.1 Implement per-game arming, locale selection, permission and provider checks. Verify that session loss, unsupported languages and disarming give clear feedback.
- [ ] 2.2 Implement name resolution, aliases, localized corrections and utterance deduplication. Use fixtures from the trial to verify each intended action and rejection.

## 3. Cross-device integration

- [ ] 3.1 Route accepted voice commands through the same phone bridge as taps. Verify a single saved action per utterance, commit feedback and read-only access for the opponent.
- [ ] 3.2 On paired physical devices test English, Ukrainian and Czech through a full game. Verify both score commands, undo/redo, manual +1, disconnect recovery and live web/phone agreement; run Wear assembly and lint.

## Release APK verification

- The organizer can open **Voice scoring** from the watch game's actions. **Preview commands** shows the recognized text and intended action without saving a score. **Arm voice** uses the paired phone for live changes.
- The trial can compare the watch's default recognizer with on-device recognition, with or without the “Ping Pong” prefix. **Keep screen awake** is on by default while armed and can be turned off to exercise the watch's ambient behavior.
- The implementation passed 40 text-only command checks, including both command orders in all three languages, aliases, collisions, corrections and conflicting recognition alternatives. Signed release assembly and Wear lint passed. The open tasks still need recorded trial transcripts and verification on paired physical devices.
