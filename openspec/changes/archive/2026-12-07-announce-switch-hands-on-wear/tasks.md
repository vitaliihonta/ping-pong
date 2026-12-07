# Tasks

## 1. Android phone and shared protocol

- [x] 1.1 Share the existing reminder rule with the phone's watch bridge and add the optional snapshot field. Verify both targets, terminal results, and decoding old snapshots.

## 2. Wear OS

- [x] 2.1 Announce a newly observed boundary once per selected game view. Exercise duplicate snapshots, undo and redo, reconnect, opening saved scores, and read-only participants.
- [x] 2.2 Add local speech with vibration fallback and exclude its playback from mic capture. Verify both Android targets build and lint and exercise playback on a Wear OS device or emulator.

## 3. Paired verification

- [x] 3.1 With a paired watch and phone, score from another client through a reminder boundary, verify the cue is audible once and is not captured as a command, and verify reconnect does not replay it.
