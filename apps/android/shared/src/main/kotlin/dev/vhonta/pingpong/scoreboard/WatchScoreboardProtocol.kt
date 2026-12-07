package dev.vhonta.pingpong.scoreboard

import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

internal object WatchScoreboardProtocol {
    const val capability = "ping_pong_scoreboard_phone_v1"
    const val path = "/ping-pong/scoreboard/v1"
    const val changed = "$path/changed"
}

internal data class WatchGame(
    val accountId: String,
    val competitionId: String,
    val gameId: String,
) {
    fun json() = JSONObject().put("accountId", accountId).put("competitionId", competitionId).put("gameId", gameId)

    companion object {
        fun read(data: JSONObject) = WatchGame(
            data.uuid("accountId"), data.uuid("competitionId"), data.uuid("gameId"),
        )
    }
}

internal enum class WatchCommandKind { Point, Undo, Redo, Finish }

internal data class WatchCommand(
    val game: WatchGame,
    val actionId: String,
    val kind: WatchCommandKind,
    val targetId: String,
    val expectedSequence: Long? = null,
) {
    fun json() = JSONObject().put("game", game.json()).put("actionId", actionId)
        .put("kind", kind.name).put("targetId", targetId).put("expectedSequence", expectedSequence)

    companion object {
        fun read(data: JSONObject): WatchCommand {
            val kind = WatchCommandKind.valueOf(data.getString("kind"))
            val sequence = if (kind == WatchCommandKind.Point) null else data.getLong("expectedSequence")
            require(sequence == null || sequence in 0..9_007_199_254_740_991L)
            return WatchCommand(
                WatchGame.read(data.getJSONObject("game")), data.uuid("actionId"), kind,
                data.uuid("targetId"), sequence,
            )
        }
    }
}

internal data class WatchPlayer(val id: String, val name: String, val score: Long) {
    fun json() = JSONObject().put("id", id).put("name", name).put("score", score)

    companion object {
        fun read(data: JSONObject) = WatchPlayer(data.uuid("id"), data.getString("name"), data.getLong("score"))
    }
}

internal data class WatchCorrection(val targetId: String, val label: String) {
    fun json() = JSONObject().put("targetId", targetId).put("label", label)

    companion object {
        fun read(data: JSONObject) = WatchCorrection(data.uuid("targetId"), data.getString("label"))
    }
}

internal data class WatchSnapshot(
    val game: WatchGame,
    val revision: Long,
    val players: List<WatchPlayer>,
    val result: String?,
    val organizer: Boolean,
    val canScore: Boolean,
    val historyVersion: Long?,
    val undo: WatchCorrection?,
    val redo: WatchCorrection?,
    val dismissalRevision: Long? = null,
    val canFinish: Boolean = false,
    val switchHands: Boolean = false,
    val confirmedActionId: String? = null,
) {
    fun json() = JSONObject().put("game", game.json()).put("revision", revision)
        .put("players", JSONArray(players.map { it.json() })).put("result", result)
        .put("organizer", organizer).put("canScore", canScore).put("historyVersion", historyVersion)
        .put("undo", undo?.json()).put("redo", redo?.json())
        .put("dismissalRevision", dismissalRevision).put("canFinish", canFinish)
        .put("switchHands", switchHands).put("confirmedActionId", confirmedActionId)

    companion object {
        fun read(data: JSONObject): WatchSnapshot {
            val players = data.getJSONArray("players")
            require(players.length() == 2)
            return WatchSnapshot(
                WatchGame.read(data.getJSONObject("game")), data.getLong("revision"),
                List(players.length()) { WatchPlayer.read(players.getJSONObject(it)) },
                if (data.isNull("result")) null else data.getString("result"),
                data.getBoolean("organizer"), data.getBoolean("canScore"),
                if (data.isNull("historyVersion")) null else data.getLong("historyVersion"),
                data.optJSONObject("undo")?.let(WatchCorrection::read),
                data.optJSONObject("redo")?.let(WatchCorrection::read),
                if (data.isNull("dismissalRevision")) null else data.getLong("dismissalRevision"),
                data.optBoolean("canFinish"),
                data.optBoolean("switchHands"),
                if (data.isNull("confirmedActionId")) null else data.uuid("confirmedActionId"),
            )
        }
    }
}

internal fun JSONObject.uuid(key: String): String {
    val value = getString(key)
    require(UUID.fromString(value).toString() == value)
    return value
}
