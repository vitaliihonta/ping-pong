package dev.vhonta.pingpong.mobile

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import androidx.compose.ui.text.input.KeyboardType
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
    BackHandler(enabled = page == PingPongModel.Page.Detail) { model.show(PingPongModel.Page.Games) }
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
                    TextButton(onClick = { model.show(PingPongModel.Page.Games) }, enabled = !model.busy) { Text("Games") }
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
                page == PingPongModel.Page.Games -> Games(model, profile)
                page == PingPongModel.Page.Competitions -> Competitions(model)
                page == PingPongModel.Page.CompetitionDetail -> CompetitionDetailScreen(model, profile)
                page == PingPongModel.Page.Scoreboard -> CompetitionScoreboard(model, profile)
                else -> model.game?.let { GameDetail(model, it, profile) }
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

@Composable
private fun Games(model: PingPongModel, profile: Player) {
    Text("Games", style = MaterialTheme.typography.titleLarge)
    model.players?.let { players ->
        StartGame(players.filter { it.id != profile.id }, model.busy, model::startGame)
    }
    OutlinedButton(
        onClick = { model.show(PingPongModel.Page.Games) },
        enabled = !model.busy,
    ) { Text("Refresh games") }
    model.games?.let { games ->
        if (games.isEmpty()) Text("No games yet.")
        games.forEach { game ->
            Card(
                onClick = { model.openGame(game.id) },
                enabled = !model.busy,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    GameSummary(game)
                }
            }
        }
    }
}

@Composable
private fun StartGame(opponents: List<Player>, busy: Boolean, start: (String) -> Unit) {
    var opponentId by rememberSaveable { mutableStateOf("") }
    var expanded by rememberSaveable { mutableStateOf(false) }
    val opponent = opponents.find { it.id == opponentId }
    Text("Start a game", style = MaterialTheme.typography.titleMedium)
    if (opponents.isEmpty()) {
        Text("Another player needs to register before you can start a game.")
        return
    }
    Box {
        OutlinedButton(onClick = { expanded = true }, enabled = !busy) {
            Text(opponent?.displayName ?: "Choose an opponent")
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            opponents.forEach { player ->
                DropdownMenuItem(text = { Text(player.displayName) }, onClick = {
                    opponentId = player.id
                    expanded = false
                })
            }
        }
    }
    Button(onClick = { opponent?.let { start(it.id) } }, enabled = !busy && opponent != null) {
        Text("Start game")
    }
}

@Composable
private fun GameDetail(model: PingPongModel, game: Game, profile: Player) {
    Text("Game details", style = MaterialTheme.typography.titleLarge)
    GameSummary(game)
    game.closedAt?.let { Text("Closed ${formatTime(it)}") }
    OutlinedButton(onClick = model::refreshGame, enabled = !model.busy) { Text("Refresh game") }
    if (game.scores == null && game.creator.id == profile.id) {
        CloseGame(game, model.busy, model::closeGame)
    }
}

@Composable
private fun GameSummary(game: Game) {
    Text(if (game.scores == null) "Open" else "Closed", style = MaterialTheme.typography.labelLarge)
    Text("${game.creator.displayName} (creator)${game.scores?.let { " · ${it.creator}" }.orEmpty()}")
    Text("${game.opponent.displayName} (opponent)${game.scores?.let { " · ${it.opponent}" }.orEmpty()}")
    Text("Started ${formatTime(game.startedAt)}", style = MaterialTheme.typography.bodySmall)
}

@Composable
private fun CloseGame(game: Game, busy: Boolean, close: (Scores) -> Unit) {
    var creatorScore by rememberSaveable(game.id) { mutableStateOf("") }
    var opponentScore by rememberSaveable(game.id) { mutableStateOf("") }
    val creator = parseScore(creatorScore)
    val opponent = parseScore(opponentScore)
    Text("Record final scores", style = MaterialTheme.typography.titleMedium)
    ScoreField("${game.creator.displayName} (creator)", creatorScore, busy) { creatorScore = it }
    ScoreField("${game.opponent.displayName} (opponent)", opponentScore, busy) { opponentScore = it }
    Text("Scores are final once the game is closed.")
    Button(
        onClick = { if (creator != null && opponent != null) close(Scores(creator, opponent)) },
        enabled = !busy && creator != null && opponent != null,
    ) { Text("Save scores and close game") }
}

@Composable
private fun ScoreField(label: String, value: String, busy: Boolean, change: (String) -> Unit) {
    val invalid = value.isNotEmpty() && parseScore(value) == null
    OutlinedTextField(
        value = value, onValueChange = change, label = { Text(label) }, singleLine = true,
        enabled = !busy, isError = invalid, modifier = Modifier.fillMaxWidth(),
        supportingText = { if (invalid) Text("Enter a nonnegative whole number.") },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
}

private fun parseScore(value: String): Long? =
    value.takeIf { it.isNotEmpty() && it.all { digit -> digit in '0'..'9' } }
        ?.toLongOrNull()?.takeIf { it <= 9_007_199_254_740_991L }

internal fun formatTime(value: String): String = runCatching {
    DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM).withZone(ZoneId.systemDefault())
        .format(Instant.parse(value))
}.getOrDefault(value)
