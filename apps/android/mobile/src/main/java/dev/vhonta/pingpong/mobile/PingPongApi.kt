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
    val bytes = requestBytes(endpoint, contentType, body?.toByteArray(Charsets.UTF_8), bearer)
    return JSONObject(bytes.toString(Charsets.UTF_8))
}

private fun requestBytes(
    endpoint: String,
    contentType: String? = null,
    body: ByteArray? = null,
    bearer: String? = null,
    accept: String = "application/json",
    responseLimit: Int = 0,
): ByteArray {
    val url = URL(endpoint)
    check(url.protocol == "https") { "Requests must use HTTPS" }
    val connection = url.openConnection() as HttpURLConnection
    try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 10_000
        connection.readTimeout = 10_000
        connection.setRequestProperty("Accept", accept)
        if (bearer != null) connection.setRequestProperty("Authorization", "Bearer $bearer")
        if (body != null) {
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", contentType)
            connection.setFixedLengthStreamingMode(body.size)
            connection.outputStream.use { it.write(body) }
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
        return connection.inputStream.use {
            if (responseLimit == 0) it.readBytes()
            else it.readLimited(responseLimit)
        }
    } finally {
        connection.disconnect()
    }
}

internal data class Player(val id: String, val displayName: String, val avatarUrl: String? = null)

internal enum class FriendshipStatus(val value: String) {
    Incoming("incoming"),
    Outgoing("outgoing"),
    Friends("friends"),
}

internal data class Relationship(val playerId: String, val status: FriendshipStatus)
internal data class Account(val email: String, val player: Player?)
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
    val target: Int,
    val status: CompetitionGameStatus,
    val tied: Boolean,
    val winnerId: String?,
    val scores: List<CompetitionScore>,
    val createdAt: String,
    val endedAt: String?,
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

    fun friendships(): List<Relationship> =
        request("me/friendships").getJSONArray("relationships").objects { it.toRelationship() }

    fun updateFriendship(playerId: String, accept: Boolean): Relationship {
        val action = if (accept) "accept" else "request"
        return request("me/friendships/${Uri.encode(playerId)}/$action", JSONObject()).toRelationship()
    }

    fun competitions(): List<CompetitionSummary> =
        request("competitions").getJSONArray("competitions").objects { it.toCompetitionSummary() }

    fun competition(id: String): Competition = request("competitions/${Uri.encode(id)}").toCompetition()

    fun createCompetition(name: String, playerIds: List<String>): Competition {
        val body = JSONObject().put("name", name).put("playerIds", JSONArray(playerIds))
        return request("competitions", body).toCompetition()
    }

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

    fun abandonGame(id: String, gameId: String): CompetitionGame =
        request("competitions/${Uri.encode(id)}/games/${Uri.encode(gameId)}/abandon", JSONObject())
            .toCompetitionGame()

    fun saveAvatar(photo: ByteArray?): Player {
        val response = if (photo == null) request("me/avatar/remove", JSONObject())
        else JSONObject(
            requestBytes("$apiOrigin/api/me/avatar", "application/octet-stream", photo, token)
                .toString(Charsets.UTF_8),
        )
        return response.getJSONObject("player").toPlayer()
    }

    fun avatar(path: String): ByteArray {
        require(path.matches(avatarPath))
        return requestBytes("$apiOrigin$path", bearer = token, accept = "image/webp", responseLimit = 256 * 1024)
    }

    fun endCompetition(id: String): Competition =
        request("competitions/${Uri.encode(id)}/end", JSONObject()).toCompetition()

    private fun request(path: String, body: JSONObject? = null) =
        requestJson("$apiOrigin/api/$path", "application/json", body?.toString(), token)
}

private val avatarPath = Regex("/api/players/[a-f0-9-]{36}/avatar/[a-f0-9-]{36}\\.webp")

private fun JSONObject.toRelationship() = Relationship(
    getString("playerId"),
    FriendshipStatus.entries.first { it.value == getString("status") },
)

private fun JSONObject.toPlayer() = Player(
    getString("id"),
    getString("displayName"),
    optString("avatarUrl").takeIf { it.matches(avatarPath) },
)

private fun <T> JSONArray.objects(transform: (JSONObject) -> T): List<T> =
    List(length()) { transform(getJSONObject(it)) }

private fun JSONObject.toCompetitionSummary() = CompetitionSummary(
    id = getString("id"),
    name = getString("name"),
    organizer = getJSONObject("organizer").toPlayer(),
    roster = getJSONArray("roster").objects { it.toPlayer() },
    createdAt = getString("createdAt"),
    isOpen = getString("status") == "open",
)

private fun JSONObject.toCompetition() = Competition(
    summary = toCompetitionSummary(),
    games = getJSONArray("games").objects { it.toCompetitionGame() },
    revision = optLong("revision", 0),
)

private fun JSONObject.toCompetitionGame(): CompetitionGame {
    val status = getString("status")
    return CompetitionGame(
        id = getString("id"),
        target = getInt("target"),
        status = CompetitionGameStatus.entries.first { it.wireValue == status },
        tied = getBoolean("tied"),
        winnerId = if (isNull("winnerId")) null else getString("winnerId"),
        createdAt = optString("createdAt"),
        endedAt = if (isNull("endedAt")) null else getString("endedAt"),
        scores = getJSONArray("players").objects { CompetitionScore(it.getString("id"), it.getLong("score")) },
    )
}

internal fun java.io.InputStream.readLimited(limit: Int): ByteArray {
    val output = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (true) {
        val count = read(buffer)
        if (count < 0) return output.toByteArray()
        if (count > limit - output.size()) throw ApiFailure(413, "PHOTO_TOO_LARGE", "Choose a photo under 5 MB.")
        output.write(buffer, 0, count)
    }
}
