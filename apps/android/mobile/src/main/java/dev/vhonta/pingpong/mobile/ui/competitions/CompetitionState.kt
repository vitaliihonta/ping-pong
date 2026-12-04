package dev.vhonta.pingpong.mobile.ui.competitions

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.vhonta.pingpong.mobile.data.competitions.Competition
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionGame
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionGameStatus
import dev.vhonta.pingpong.mobile.data.competitions.PointAction

internal class CompetitionState {
    var detail by mutableStateOf<Competition?>(null)
        private set
    var selectedGameId by mutableStateOf<String?>(null)
    var pendingPoints by mutableStateOf<Map<String, PointAction>>(emptyMap())
    var savingPoint by mutableStateOf(false)

    fun open(saved: Competition) {
        detail = saved
        selectedGameId = null
    }

    fun applySnapshot(saved: Competition) {
        val current = detail ?: return
        if (saved.summary.id == current.summary.id && saved.revision >= current.revision &&
            (current.summary.isOpen || !saved.summary.isOpen)) {
            if (!saved.summary.isOpen) {
                detail = saved
                return
            }
            val games = saved.games.associateByTo(linkedMapOf()) { it.id }
            for (known in current.games) {
                val incoming = games[known.id]
                if (incoming == null || !incoming.covers(known)) games[known.id] = known
            }
            detail = saved.copy(games = games.values.toList())
        }
    }

    fun applyEnd(saved: Competition) {
        val current = detail ?: return
        if (saved.summary.id == current.summary.id && current.summary.isOpen && !saved.summary.isOpen) {
            detail = saved.copy(revision = maxOf(saved.revision, current.revision))
        }
    }

    fun applyGame(competitionId: String, saved: CompetitionGame) {
        val current = detail ?: return
        if (current.summary.id != competitionId || !current.summary.isOpen) return
        val known = current.games.find { it.id == saved.id }
        if (known != null && !saved.covers(known)) return
        val games = if (known != null) {
            current.games.map { if (it.id == saved.id) saved else it }
        } else {
            current.games + saved
        }
        detail = current.copy(games = games)
    }

    fun clear() {
        detail = null
        selectedGameId = null
        pendingPoints = emptyMap()
    }
}

private fun CompetitionGame.covers(previous: CompetitionGame): Boolean =
    previous.status == CompetitionGameStatus.InProgress &&
        previous.scores.all { saved ->
            (scores.find { it.playerId == saved.playerId }?.points ?: -1) >= saved.points
        }
