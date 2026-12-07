# Tasks

## 1. Shared Uchiha theme and Wear OS

- [ ] 1.1 Select Uchiha colors for all three ring states, regenerate shared tokens if needed, and run `npm run check:tokens`.
- [ ] 1.2 Wire capture and request lifecycle state into the Wear OS voice state holder. Exercise overlapping speech, discarded clips, confirmed saves, timeout, disarm, and account or game changes.
- [ ] 1.3 Add the ring and accessible status to the points page. Verify the scores, tap targets, swipes, preview results, and actions-page feedback on a small round watch. Run `:wear:assembleDebug` and `:wear:lintDebug`.

## 2. Paired verification

- [ ] 2.1 On a paired watch and phone, arm voice, speak a point, observe all three states, and verify one saved score and one haptic confirmation. Disconnect and confirm that the ring clears and the actions page shows a recovery message.
