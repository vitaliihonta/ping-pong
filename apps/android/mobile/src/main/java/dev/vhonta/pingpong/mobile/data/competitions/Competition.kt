package dev.vhonta.pingpong.mobile.data.competitions

import dev.vhonta.pingpong.mobile.data.players.Player

internal data class CompetitionSummary(
    val id: String,
    val name: String,
    val organizer: Player,
    val roster: List<Player>,
    val createdAt: String,
    val isOpen: Boolean,
)

internal data class Competition(
    val summary: CompetitionSummary,
    val games: List<CompetitionGame>,
    val revision: Long,
)

internal data class CompetitionScore(val playerId: String, val points: Long)

internal enum class CompetitionGameStatus(val wireValue: String) {
    InProgress("in_progress"),
    Finished("finished"),
    Abandoned("abandoned"),
}

internal data class CompetitionGame(
    val id: String,
    val creatorId: String,
    val target: Int,
    val status: CompetitionGameStatus,
    val tied: Boolean,
    val winnerId: String?,
    val scores: List<CompetitionScore>,
    val createdAt: String,
    val endedAt: String?,
    val rematchOfId: String?,
    val createdRevision: Long?,
)

internal data class CompetitionGameSetup(val firstPlayerId: String, val secondPlayerId: String, val target: Int)

internal data class PointAction(val playerId: String, val actionId: String)
