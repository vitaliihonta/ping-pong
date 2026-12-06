# Tasks

## 1. Wear OS feasibility trial

- [ ] 1.1 Build an isolated native listening trial. Record watch model, OS, provider, available languages and connectivity. Exercise a full game in each language with one activation, realistic rally pauses and wrist lowered.
- [ ] 1.2 Test both command orders with both players, names with inflection, duplicates and background conversations including “Anna won”. Record missed and false awards, repeated activations, latency and battery change. Review evidence before enabling the integrated mode.

## 2. Wear OS commands

- [ ] 2.1 Implement per-game arming, locale selection, permission and provider checks. Verify that session loss, unsupported languages and disarming give clear feedback.
- [ ] 2.2 Implement name resolution, aliases, localized corrections and utterance deduplication. Use fixtures from the trial to verify each intended action and rejection.

## 3. Cross-device integration

- [ ] 3.1 Route accepted voice commands through the same phone bridge as taps. Verify a single saved action per utterance, commit feedback and read-only access for the opponent.
- [ ] 3.2 On paired physical devices test English, Ukrainian and Czech through a full game. Verify both score commands, undo/redo, manual +1, disconnect recovery and live web/phone agreement; run Wear assembly and lint.
