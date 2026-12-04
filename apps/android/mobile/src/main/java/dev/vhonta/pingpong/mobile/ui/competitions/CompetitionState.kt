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
        private set
    private var scoreboardRevision: Long? = null
    var pendingPoints by mutableStateOf<Map<String, PointAction>>(emptyMap())
    var savingPoint by mutableStateOf(false)

    fun open(saved: Competition) {
        detail = saved
        selectGame(null)
    }

    fun selectGame(id: String?, revision: Long? = null) {
        selectedGameId = id
        scoreboardRevision = revision
    }

    fun applySnapshot(saved: Competition, viewerId: String?) {
        val current = detail ?: return
        if (saved.summary.id == current.summary.id && saved.revision >= current.revision &&
            (current.summary.isOpen || !saved.summary.isOpen)) {
            followRematch(saved, viewerId)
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

    private fun followRematch(saved: Competition, viewerId: String?) {
        val sourceId = selectedGameId ?: return
        val baseline = scoreboardRevision
        if (baseline == null) {
            scoreboardRevision = saved.revision
            return
        }
        val source = saved.games.find { it.id == sourceId } ?: return
        if (source.scores.none { it.playerId == viewerId }) return
        val rematch = saved.games
            .filter { it.rematchOfId == sourceId && (it.createdRevision ?: 0) in (baseline + 1)..saved.revision }
            .maxByOrNull { it.createdRevision ?: 0 } ?: return
        selectGame(rematch.id, saved.revision)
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
        selectGame(null)
        pendingPoints = emptyMap()
    }
}

private fun CompetitionGame.covers(previous: CompetitionGame): Boolean =
    previous.status == CompetitionGameStatus.InProgress &&
        previous.scores.all { saved ->
            (scores.find { it.playerId == saved.playerId }?.points ?: -1) >= saved.points
        }
