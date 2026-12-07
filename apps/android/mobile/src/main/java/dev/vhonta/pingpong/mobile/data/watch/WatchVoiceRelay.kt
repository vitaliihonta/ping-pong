package dev.vhonta.pingpong.mobile.data.watch

import android.os.SystemClock
import dev.vhonta.pingpong.mobile.data.network.ApiFailure
import dev.vhonta.pingpong.mobile.data.network.apiOrigin
import dev.vhonta.pingpong.mobile.data.network.apiRequest
import dev.vhonta.pingpong.mobile.data.network.requestBytes
import dev.vhonta.pingpong.mobile.ui.session.SessionState
import dev.vhonta.pingpong.scoreboard.WatchGame
import dev.vhonta.pingpong.scoreboard.WatchVoiceProtocol
import dev.vhonta.pingpong.scoreboard.uuid
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal class WatchVoiceRelay(private val session: SessionState) {
    private data class Action(val game: WatchGame, val sessionId: String, val utteranceId: String) {
        val path get() = "competitions/${game.competitionId}/games/${game.gameId}/voice"
        fun saveRequest() = JSONObject().put("sessionId", sessionId).put("utteranceId", utteranceId)
    }

    private data class Prepared(val nodeId: String, val applicationVersion: Int, val expiresAt: Long)
    private val pending = mutableMapOf<Action, Prepared>()

    suspend fun prepare(nodeId: String, packet: ByteArray): JSONObject = relay {
        val action = readAction(WatchVoiceProtocol.metadata(packet))
        if (!signedInFor(action.game)) return@relay outcome("signed_out", "Sign in to Ping Pong on your phone.")
        val version = session.version
        val result = session.authenticated { token ->
            withContext(Dispatchers.IO) {
                val data = requestBytes("$apiOrigin/api/${action.path}/prepare", WatchVoiceProtocol.contentType,
                    packet, bearer = token, responseLimit = WatchVoiceProtocol.responseLimit, readTimeoutMillis = 15_000)
                JSONObject(data.decodeToString())
            }
        }
        if (result.optString("status") == "ready") {
            val now = SystemClock.elapsedRealtime()
            pending.entries.removeAll { it.value.expiresAt <= now }
            if (pending.size >= 128) return@relay outcome("rejected", "Too many active voice commands. Try again.")
            pending[action] = Prepared(nodeId, version, now + 30_000)
        }
        result
    }

    suspend fun save(nodeId: String, request: JSONObject): JSONObject = relay {
        val action = readAction(request)
        if (!signedInFor(action.game)) return@relay outcome("signed_out", "Sign in to Ping Pong on your phone.")
        val prepared = pending[action]
        if (prepared == null || prepared.nodeId != nodeId || prepared.applicationVersion != session.version ||
            prepared.expiresAt <= SystemClock.elapsedRealtime()
        ) return@relay outcome("rejected", "The voice command expired. Say it again.")
        session.authenticated { token ->
            withContext(Dispatchers.IO) { apiRequest(token, "${action.path}/save", action.saveRequest()) }
            WatchScoreboardApiClient(token).saved(action.game, action.utteranceId)
        }
    }

    private suspend fun signedInFor(game: WatchGame): Boolean {
        session.loadProfile(onlyIfMissing = true)
        return session.account?.player?.id == game.accountId
    }

    private fun readAction(input: JSONObject) = Action(WatchGame.read(input), input.uuid("sessionId"), input.uuid("utteranceId"))

    private suspend fun relay(block: suspend () -> JSONObject): JSONObject = try {
        block()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: ApiFailure) {
        when {
            failure.requiresSignIn -> outcome("signed_out", "Sign in to Ping Pong on your phone.")
            failure.code == "VOICE_GAME_UNAVAILABLE" -> outcome("unavailable", failure.message.orEmpty())
            failure.status in 400..499 && failure.status !in listOf(408, 429) -> outcome("rejected", failure.message.orEmpty())
            else -> outcome("unavailable", failure.message.orEmpty())
        }
    } catch (_: Exception) {
        outcome("unavailable", "Could not reach the voice scoring service.")
    }

    private fun outcome(status: String, message: String) = JSONObject().put("status", status).put("message", message)
}
