package dev.vhonta.pingpong.mobile.ui.players

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.vhonta.pingpong.mobile.app.PingPongModel
import dev.vhonta.pingpong.mobile.data.players.FriendshipStatus
import dev.vhonta.pingpong.mobile.data.players.Player
import dev.vhonta.pingpong.mobile.ui.theme.PlayerAvatar

@Composable
internal fun Directory(model: PingPongModel, profile: Player) {
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) model.saveAvatar(uri)
    }
    Text("Players", style = MaterialTheme.typography.titleLarge)
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PlayerAvatar(model, profile, 44.dp)
                Text(profile.displayName, style = MaterialTheme.typography.titleMedium)
            }
            Button(
                enabled = !model.busy,
                onClick = { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            ) { Text("Choose profile photo") }
            if (profile.avatarUrl != null) {
                OutlinedButton(onClick = { model.saveAvatar(null) }, enabled = !model.busy) { Text("Remove photo") }
            }
        }
    }
    OutlinedButton(
        onClick = { model.show(PingPongModel.Page.Players) },
        enabled = !model.busy,
    ) { Text("Refresh players") }
    model.players?.forEach { player ->
        Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PlayerAvatar(model, player)
                Text(player.displayName, Modifier.weight(1f))
                val friendships = model.friendships
                if (friendships != null && player.id != profile.id) {
                    when (friendships[player.id]) {
                        FriendshipStatus.Friends -> Text("Friends", style = MaterialTheme.typography.bodySmall)
                        FriendshipStatus.Outgoing -> Text("Request sent", style = MaterialTheme.typography.bodySmall)
                        FriendshipStatus.Incoming -> TextButton(
                            onClick = { model.updateFriendship(player.id, accept = true) },
                            enabled = !model.busy,
                        ) { Text("Accept request") }
                        null -> TextButton(
                            onClick = { model.updateFriendship(player.id, accept = false) },
                            enabled = !model.busy,
                        ) { Text("Add friend") }
                    }
                }
            }
        }
    }
}
