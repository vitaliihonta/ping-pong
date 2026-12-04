package dev.vhonta.pingpong.mobile.data.invitations

import android.net.Uri
import dev.vhonta.pingpong.mobile.data.network.apiRequest
import dev.vhonta.pingpong.mobile.data.network.objects
import org.json.JSONObject

internal data class GameInvitation(
    val id: String,
    val competitionId: String,
    val competitionName: String,
    val gameId: String,
)

internal class GameInvitationApiClient(private val token: String) {
    fun list(): List<GameInvitation> =
        apiRequest(token, "game-invitations").getJSONArray("invitations").objects {
            GameInvitation(
                it.getString("id"),
                it.getString("competitionId"),
                it.getString("competitionName"),
                it.getString("gameId"),
            )
        }

    fun acknowledge(id: String) {
        apiRequest(token, "game-invitations/${Uri.encode(id)}/acknowledge", JSONObject())
    }
}
