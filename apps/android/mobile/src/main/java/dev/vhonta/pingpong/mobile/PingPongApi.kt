package dev.vhonta.pingpong.mobile

import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

internal const val apiOrigin = "https://ping-pong.vhonta.workers.dev"

internal class ApiFailure(
    val status: Int,
    val code: String?,
    message: String,
) : Exception(message) {
    val requiresSignIn: Boolean
        get() = status in 300..399 || status == 401 || (status == 403 && code == null)
}

internal fun requestJson(
    endpoint: String,
    contentType: String? = null,
    body: String? = null,
    bearer: String? = null,
): JSONObject {
    val url = URL(endpoint)
    check(url.protocol == "https") { "Requests must use HTTPS" }
    val connection = url.openConnection() as HttpURLConnection
    try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 10_000
        connection.readTimeout = 10_000
        connection.setRequestProperty("Accept", "application/json")
        if (bearer != null) connection.setRequestProperty("Authorization", "Bearer $bearer")
        if (body != null) {
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", contentType)
            connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
        }
        val status = connection.responseCode
        if (status !in 200..299) {
            val error = connection.errorStream?.bufferedReader()?.use { reader ->
                runCatching { JSONObject(reader.readText()) }.getOrNull()
            }
            throw ApiFailure(
                status,
                error?.optString("code")?.takeIf { it.isNotBlank() },
                error?.optString("message")?.takeIf { it.isNotBlank() } ?: "Request failed (HTTP $status).",
            )
        }
        return JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
    } finally {
        connection.disconnect()
    }
}

internal data class Player(val id: String, val displayName: String)
internal data class Account(val email: String, val player: Player?)
internal data class Scores(val creator: Long, val opponent: Long)
internal data class Game(
    val id: String,
    val creator: Player,
    val opponent: Player,
    val startedAt: String,
    val closedAt: String?,
    val scores: Scores?,
)

internal data class CompetitionSummary(
    val id: String,
    val organizer: Player,
    val roster: List<Player>,
    val createdAt: String,
    val isOpen: Boolean,
)

internal data class Competition(val summary: CompetitionSummary, val games: List<CompetitionGame>)

internal data class CompetitionScore(val playerId: String, val points: Long)

internal enum class CompetitionGameStatus(val wireValue: String) {
    InProgress("in_progress"),
    Finished("finished"),
    Abandoned("abandoned"),
}

internal data class CompetitionGame(
    val id: String,
    val target: Int,
    val status: CompetitionGameStatus,
    val tied: Boolean,
    val winnerId: String?,
    val scores: List<CompetitionScore>,
)

internal data class CompetitionGameSetup(val firstPlayerId: String, val secondPlayerId: String, val target: Int)

internal data class PointAction(val playerId: String, val actionId: String)

internal class PingPongApi(private val token: String) {
    fun me(): Account {
        val response = request("me")
        val profile = response.optJSONObject("player")
        return if (profile == null) Account(response.getString("email"), null)
        else Account(profile.getString("email"), profile.toPlayer())
    }

    fun register(email: String, name: String): Account {
        val body = JSONObject().put("email", email).put("displayName", name)
        val profile = request("players", body).getJSONObject("player")
        return Account(profile.getString("email"), profile.toPlayer())
    }

    fun players(): List<Player> = request("players").getJSONArray("players").objects { it.toPlayer() }

    fun games(): List<Game> = request("games").getJSONArray("games").objects { it.toGame() }

    fun game(id: String): Game = request("games/${Uri.encode(id)}").toGame()

    fun start(opponentId: String): Game =
        request("games", JSONObject().put("opponentPlayerId", opponentId)).toGame()

    fun close(id: String, scores: Scores): Game {
        val body = JSONObject().put("creatorScore", scores.creator).put("opponentScore", scores.opponent)
        return request("games/${Uri.encode(id)}/close", body).toGame()
    }

    fun competitions(): List<CompetitionSummary> =
        request("competitions").getJSONArray("competitions").objects { it.toCompetitionSummary() }

    fun competition(id: String): Competition = request("competitions/${Uri.encode(id)}").toCompetition()

    fun createCompetition(playerIds: List<String>): Competition =
        request("competitions", JSONObject().put("playerIds", JSONArray(playerIds))).toCompetition()

    fun addCompetitionGame(id: String, setup: CompetitionGameSetup): CompetitionGame {
        val body = JSONObject().put("firstPlayerId", setup.firstPlayerId)
            .put("secondPlayerId", setup.secondPlayerId).put("target", setup.target)
        return request("competitions/${Uri.encode(id)}/games", body).toCompetitionGame()
    }

    fun awardPoint(id: String, gameId: String, action: PointAction): CompetitionGame {
        val body = JSONObject().put("playerId", action.playerId).put("actionId", action.actionId)
        return request("competitions/${Uri.encode(id)}/games/${Uri.encode(gameId)}/points", body)
            .toCompetitionGame()
    }

    fun rematch(id: String, gameId: String): CompetitionGame =
        request("competitions/${Uri.encode(id)}/games/${Uri.encode(gameId)}/rematch", JSONObject())
            .toCompetitionGame()

    fun endCompetition(id: String): Competition =
        request("competitions/${Uri.encode(id)}/end", JSONObject()).toCompetition()

    private fun request(path: String, body: JSONObject? = null) =
        requestJson("$apiOrigin/api/$path", "application/json", body?.toString(), token)
}

private fun JSONObject.toPlayer() = Player(getString("id"), getString("displayName"))

private fun JSONObject.toGame() = Game(
    id = getString("id"),
    creator = getJSONObject("creator").toPlayer(),
    opponent = getJSONObject("opponent").toPlayer(),
    startedAt = getString("startedAt"),
    closedAt = if (isNull("closedAt")) null else getString("closedAt"),
    scores = optJSONObject("finalScore")?.let { Scores(it.getLong("creator"), it.getLong("opponent")) },
)

private fun <T> JSONArray.objects(transform: (JSONObject) -> T): List<T> =
    List(length()) { transform(getJSONObject(it)) }

private fun JSONObject.toCompetitionSummary() = CompetitionSummary(
    id = getString("id"),
    organizer = getJSONObject("organizer").toPlayer(),
    roster = getJSONArray("roster").objects { it.toPlayer() },
    createdAt = getString("createdAt"),
    isOpen = getString("status") == "open",
)

private fun JSONObject.toCompetition() = Competition(
    summary = toCompetitionSummary(),
    games = getJSONArray("games").objects { it.toCompetitionGame() },
)

private fun JSONObject.toCompetitionGame(): CompetitionGame {
    val status = getString("status")
    return CompetitionGame(
        id = getString("id"),
        target = getInt("target"),
        status = CompetitionGameStatus.entries.first { it.wireValue == status },
        tied = getBoolean("tied"),
        winnerId = if (isNull("winnerId")) null else getString("winnerId"),
        scores = getJSONArray("players").objects { CompetitionScore(it.getString("id"), it.getLong("score")) },
    )
}
