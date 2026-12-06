package dev.vhonta.pingpong.wear.data

import android.content.Context
import com.google.android.gms.tasks.Task
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.Node
import com.google.android.gms.wearable.Wearable
import dev.vhonta.pingpong.scoreboard.WatchScoreboardProtocol
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

internal class ScoreboardPhoneClient(context: Context) {
    private val capabilities = Wearable.getCapabilityClient(context)
    private val messages = Wearable.getMessageClient(context)

    suspend fun find(preferred: String?): Node? = withTimeout(4_000L) {
        val reachable = capabilities.getCapability(
            WatchScoreboardProtocol.capability, CapabilityClient.FILTER_REACHABLE,
        ).await().nodes
        reachable.firstOrNull { it.id == preferred } ?:
            reachable.sortedWith(compareByDescending<Node> { it.isNearby }.thenBy { it.id }).firstOrNull()
    }

    suspend fun request(phoneId: String, action: String, body: JSONObject = JSONObject()): JSONObject =
        withTimeout(12_000L) {
            val reply = messages.sendRequest(
                phoneId, "${WatchScoreboardProtocol.path}/$action", body.toString().encodeToByteArray(),
            ).await()
            JSONObject(reply.decodeToString())
        }

    fun listen(onChanged: (String) -> Unit): () -> Unit {
        val listener = MessageClient.OnMessageReceivedListener { event ->
            if (event.path == WatchScoreboardProtocol.changed) onChanged(event.sourceNodeId)
        }
        messages.addListener(listener)
        return { messages.removeListener(listener) }
    }
}

internal suspend fun <T> Task<T>.await(): T = suspendCancellableCoroutine { continuation ->
    addOnCompleteListener { result ->
        when {
            result.isCanceled -> continuation.cancel()
            result.isSuccessful -> continuation.resume(result.result)
            else -> continuation.resumeWithException(result.exception ?: IllegalStateException("Data Layer request failed"))
        }
    }
}
