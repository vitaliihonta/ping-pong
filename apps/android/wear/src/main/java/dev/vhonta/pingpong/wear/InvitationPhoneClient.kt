package dev.vhonta.pingpong.wear

import android.content.Context
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.Wearable
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal class InvitationPhoneClient(context: Context) {
    private val capabilities = Wearable.getCapabilityClient(context)
    private val messages = Wearable.getMessageClient(context)

    suspend fun pending(): String? = request("pending", "").takeIf { it.length == 36 }

    suspend fun open(id: String): String = request("open", id)

    private suspend fun request(action: String, data: String): String = withContext(Dispatchers.IO) {
        val phones = Tasks.await(
            capabilities.getCapability("ping_pong_invitation_phone", CapabilityClient.FILTER_REACHABLE),
            4, TimeUnit.SECONDS,
        ).nodes
        val phone = phones.firstOrNull { it.isNearby } ?: phones.firstOrNull() ?: return@withContext ""
        Tasks.await(
            messages.sendRequest(phone.id, "/ping-pong/invitations/$action", data.encodeToByteArray()),
            4, TimeUnit.SECONDS,
        ).decodeToString()
    }
}
