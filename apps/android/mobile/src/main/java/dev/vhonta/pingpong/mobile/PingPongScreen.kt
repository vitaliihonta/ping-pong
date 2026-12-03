package dev.vhonta.pingpong.mobile

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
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
    val scroll = rememberScrollState()
    LaunchedEffect(page) { scroll.scrollTo(0) }
    BackHandler(enabled = page == PingPongModel.Page.CompetitionDetail) { model.show(PingPongModel.Page.Competitions) }
    BackHandler(enabled = page == PingPongModel.Page.Scoreboard) { model.backToCompetition() }
    Scaffold { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).imePadding()
                .verticalScroll(scroll).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Ping Pong", style = MaterialTheme.typography.headlineMedium)
            if (profile != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = { model.show(PingPongModel.Page.Competitions) }, enabled = !model.busy) { Text("Competitions") }
                    TextButton(onClick = { model.show(PingPongModel.Page.Players) }, enabled = !model.busy) { Text("Players") }
                }
                HorizontalDivider()
            }
            if (model.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            model.message?.let { Text(it, color = MaterialTheme.colorScheme.onSurface) }
            when {
                account == null -> {
                    if (model.canRetryProfile) {
                        Button(onClick = model::retryProfile, enabled = !model.busy) { Text("Retry loading profile") }
                    } else {
                        Button(onClick = model::signIn, enabled = !model.busy) { Text("Sign in") }
                    }
                }
                profile == null -> Registration(account.email, model.busy, model::register)
                page == PingPongModel.Page.Players -> Directory(model)
                page == PingPongModel.Page.Competitions -> Competitions(model)
                page == PingPongModel.Page.CompetitionDetail -> CompetitionDetailScreen(model, profile)
                page == PingPongModel.Page.Scoreboard -> CompetitionScoreboard(model, profile)
            }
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
private fun Directory(model: PingPongModel) {
    Text("Players", style = MaterialTheme.typography.titleLarge)
    OutlinedButton(
        onClick = { model.show(PingPongModel.Page.Players) },
        enabled = !model.busy,
    ) { Text("Refresh players") }
    model.players?.forEach { player ->
        Card(Modifier.fillMaxWidth()) { Text(player.displayName, Modifier.padding(12.dp)) }
    }
}

internal fun formatTime(value: String): String = runCatching {
    DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM).withZone(ZoneId.systemDefault())
        .format(Instant.parse(value))
}.getOrDefault(value)
