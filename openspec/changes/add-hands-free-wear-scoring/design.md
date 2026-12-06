# Design

## Context

The watch needs a recognition session spanning rally breaks. Android exposes native speech input but documents its recognition service as unsuitable for continuous recognition. Watch model, provider, language models and ambient behavior affect feasibility. [Android speech recognition](https://developer.android.com/reference/android/speech/SpeechRecognizer)

## Goals / Non-Goals

Measure the native path before integrating writes. Hands-free acceptance requires one game-level activation and a full game of subsequent commands.

## Decisions

Trial native watch recognition in a visibly armed game session. Check support for the selected locale, microphone permission and on-device recognition where available. Measure recognition gaps, power use and interruption or ambient behavior on physical hardware. If the native provider cannot sustain the flow, record the failing combinations and bring the product trade-off back for a decision before shipping.

Use one configured language per session. Normalize case and punctuation, map accepted player-specific name forms to the two stable player IDs and permit distinct spoken aliases for collisions. Test inflected forms with native speakers. Accept point-first and name-first forms plus localized Undo point and Redo point. Resolve only complete command phrases. Try “Undo point / Restore point”, “Скасуй бал / Поверни бал” and “Vrať bod / Obnov bod” in the trial.

Bind the final utterance to an action ID and the game/account active when listening began. Deliver through the paired scoreboard handler. Give distinct feedback for confirmed, unclear and unavailable outcomes. On a winning point keep only eligible correction commands available until exiting or locking the game.

## Risks / Trade-offs

“Anna won” and “Anna one” can sound identical → measure false awards during realistic English conversation; trial an optional spoken prefix if the observed rate makes the bare phrase unreliable.

Duplicate callbacks, lifecycle restarts and stale replies → bind one command per utterance and invalidate the armed session on loss of identity, game selection or connectivity.
