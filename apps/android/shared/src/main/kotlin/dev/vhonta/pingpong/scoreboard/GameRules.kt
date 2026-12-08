package dev.vhonta.pingpong.scoreboard

import kotlin.math.abs

internal enum class GameOutcome(val wireValue: String) {
    InProgress("in_progress"),
    Finished("finished"),
}

// One copy of the game and switch-hands rules for the phone and the watch.
// deploy/fixtures/switch-hands.json keeps it in step with the backend and web rules.
internal object GameRules {
    /** A game is won at the target, by two clear points. */
    fun outcome(first: Long, second: Long, target: Int): GameOutcome =
        if (maxOf(first, second) >= target && abs(first - second) >= 2) GameOutcome.Finished
        else GameOutcome.InProgress

    /**
     * Players switch hands every 2 combined points in a game to 11 and every 5 in a game to 21.
     * From 10–10 or 20–20 they switch on every point. The finishing point never switches.
     */
    fun switchHands(first: Long, second: Long, target: Int): Boolean {
        if (outcome(first, second, target) == GameOutcome.Finished) return false
        val total = first + second
        val interval = if (target == 11) 2 else 5
        return total > 0 && (minOf(first, second) >= target - 1 || total % interval == 0L)
    }
}
