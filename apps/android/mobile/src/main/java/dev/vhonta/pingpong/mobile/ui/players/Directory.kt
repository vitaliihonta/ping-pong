package dev.vhonta.pingpong.mobile.ui.players

import android.net.Uri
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
import dev.vhonta.pingpong.mobile.data.players.FriendshipStatus
import dev.vhonta.pingpong.mobile.data.players.Player

@Composable
internal fun Directory(
    directory: PlayerDirectoryState,
    profile: Player,
    busy: Boolean,
    refresh: () -> Unit,
    saveAvatar: (Uri?) -> Unit,
    updateFriendship: (String, Boolean) -> Unit,
) {
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) saveAvatar(uri)
    }
    Text("Players", style = MaterialTheme.typography.titleLarge)
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PlayerAvatar(directory::avatar, profile, 44.dp)
                Text(profile.displayName, style = MaterialTheme.typography.titleMedium)
            }
            Button(
                enabled = !busy,
                onClick = { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            ) { Text("Choose profile photo") }
            if (profile.avatarUrl != null) {
                OutlinedButton(onClick = { saveAvatar(null) }, enabled = !busy) { Text("Remove photo") }
            }
        }
    }
    OutlinedButton(
        onClick = refresh,
        enabled = !busy,
    ) { Text("Refresh players") }
    directory.players?.forEach { player ->
        Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PlayerAvatar(directory::avatar, player)
                Text(player.displayName, Modifier.weight(1f))
                val friendships = directory.friendships
                if (friendships != null && player.id != profile.id) {
                    when (friendships[player.id]) {
                        FriendshipStatus.Friends -> Text("Friends", style = MaterialTheme.typography.bodySmall)
                        FriendshipStatus.Outgoing -> Text("Request sent", style = MaterialTheme.typography.bodySmall)
                        FriendshipStatus.Incoming -> TextButton(
                            onClick = { updateFriendship(player.id, true) },
                            enabled = !busy,
                        ) { Text("Accept request") }
                        null -> TextButton(
                            onClick = { updateFriendship(player.id, false) },
                            enabled = !busy,
                        ) { Text("Add friend") }
                    }
                }
            }
        }
    }
}
