package dev.vhonta.pingpong.mobile

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.Surface
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

@Composable
internal fun PingPongScreen(model: PingPongModel) {
    val account = model.account
    val profile = account?.player
    val page = model.page
    val viewingGame = page == PingPongModel.Page.CompetitionDetail || page == PingPongModel.Page.Scoreboard
    val current = model.competition
    val liveId = current?.summary?.id?.takeIf { viewingGame && model.foreground && current.summary.isOpen }
    val scroll = rememberScrollState()
    LaunchedEffect(page) { scroll.scrollTo(0) }
    BackHandler(enabled = page == PingPongModel.Page.CompetitionDetail) { model.show(PingPongModel.Page.Competitions) }
    BackHandler(enabled = page == PingPongModel.Page.Scoreboard) { model.backToCompetition() }
    Scaffold(
        topBar = {
            Surface(color = Color(UchihaTokens.header), contentColor = Color(UchihaTokens.headerText)) {
                Row(
                    Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 16.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Image(painterResource(R.drawable.ping_pong_mark), null, Modifier.size(32.dp))
                        Text("Ping Pong", style = MaterialTheme.typography.headlineSmall)
                    }
                    if (profile != null) PhoneNavigation(model)
                }
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).imePadding()
                .verticalScroll(scroll).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (model.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            if (liveId != null && !model.liveConnected) {
                Text("Checking for updates…", style = MaterialTheme.typography.bodySmall)
            }
            if (viewingGame) model.competitionRefreshProblem?.let {
                Text(it, color = MaterialTheme.colorScheme.onSurface)
            }
            model.message?.let { Text(it, color = MaterialTheme.colorScheme.onSurface) }
            when {
                account == null -> {
                    val retry = model.canRetryProfile
                    Button(
                        onClick = if (retry) model::retryProfile else model::signIn,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                        enabled = !model.busy,
                    ) { Text(if (retry) "Retry loading profile" else "Sign in") }
                }
                profile == null -> Registration(account.email, model.busy, model::register)
                page == PingPongModel.Page.Players -> Directory(model, profile)
                page == PingPongModel.Page.Competitions -> Competitions(model, profile)
                page == PingPongModel.Page.CompetitionDetail -> CompetitionDetailScreen(model, profile)
                page == PingPongModel.Page.Scoreboard -> CompetitionScoreboard(model, profile)
            }
        }
    }
}

@Composable
private fun PhoneNavigation(model: PingPongModel) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    Box {
        IconButton(
            onClick = { expanded = true },
            enabled = !model.busy,
            modifier = Modifier.semantics { contentDescription = "Navigation menu" },
        ) {
            Text("☰", Modifier.clearAndSetSemantics {}, style = MaterialTheme.typography.headlineSmall)
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            DropdownMenuItem(
                text = { Text("Competitions") },
                onClick = {
                    expanded = false
                    model.show(PingPongModel.Page.Competitions)
                },
            )
            DropdownMenuItem(
                text = { Text("Players") },
                onClick = {
                    expanded = false
                    model.show(PingPongModel.Page.Players)
                },
            )
        }
    }
}

@Composable
private fun Registration(email: String, busy: Boolean, register: (String) -> Unit) {
    var name by rememberSaveable(email) { mutableStateOf("") }
    Text("Register as a player", style = MaterialTheme.typography.titleLarge)
    OutlinedTextField(
        value = email, onValueChange = {}, readOnly = true, label = { Text("Verified email") },
        singleLine = true, modifier = Modifier.fillMaxWidth(),
    )
    OutlinedTextField(
        value = name, onValueChange = { name = it }, label = { Text("Display name") },
        singleLine = true, modifier = Modifier.fillMaxWidth(), enabled = !busy,
    )
    Button(onClick = { register(name) }, enabled = !busy && name.isNotBlank()) { Text("Register") }
}

@Composable
private fun Directory(model: PingPongModel, profile: Player) {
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

internal fun formatTime(value: String): String = runCatching {
    DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM).withZone(ZoneId.systemDefault())
        .format(Instant.parse(value))
}.getOrDefault(value)
