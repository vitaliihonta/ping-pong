package dev.vhonta.pingpong.mobile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

@Composable
internal fun Competitions(model: PingPongModel) {
    Text("Competitions", style = MaterialTheme.typography.titleLarge)
    model.players?.let { CreateCompetitionForm(it, model.busy, model::createCompetition) }
    OutlinedButton(
        onClick = { model.show(PingPongModel.Page.Competitions) },
        enabled = !model.busy,
    ) { Text("Refresh competitions") }
    model.competitions?.let { competitions ->
        if (competitions.isEmpty()) Text("No competitions yet.")
        competitions.forEach { competition ->
            Card(
                onClick = { model.openCompetition(competition.id) },
                enabled = !model.busy,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(competition.name, style = MaterialTheme.typography.titleMedium)
                    Text(competition.roster.joinToString(", ") { it.displayName })
                    Text("${competition.statusLabel} · ${formatTime(competition.createdAt)}")
                }
            }
        }
    }
}

@Composable
private fun CreateCompetitionForm(
    players: List<Player>,
    busy: Boolean,
    create: (String, List<String>) -> Unit,
) {
    var name by rememberSaveable { mutableStateOf("") }
    var selected by rememberSaveable { mutableStateOf(arrayListOf<String>()) }
    val roster = players.filter { it.id in selected }.map { it.id }
    Text("Create a competition", style = MaterialTheme.typography.titleMedium)
    if (players.size < 2) {
        Text("At least two players must register to create a competition.")
        return
    }
    OutlinedTextField(
        value = name,
        onValueChange = { name = it },
        label = { Text("Competition name") },
        singleLine = true,
        enabled = !busy,
        modifier = Modifier.fillMaxWidth(),
    )
    Text("Choose at least two players")
    players.forEach { player ->
        val checked = player.id in selected
        Row(
            modifier = Modifier.fillMaxWidth().toggleable(
                value = checked,
                enabled = !busy,
                role = Role.Checkbox,
                onValueChange = { select ->
                    selected = ArrayList(
                        if (select) selected + player.id else selected.filterNot { it == player.id },
                    )
                },
            ).padding(vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Checkbox(checked = checked, onCheckedChange = null, enabled = !busy)
            Text(player.displayName)
        }
    }
    Button(
        onClick = { create(name.trim(), roster) },
        enabled = !busy && name.isNotBlank() && roster.size >= 2,
    ) {
        Text("Create competition")
    }
}

@Composable
internal fun CompetitionDetailScreen(model: PingPongModel, profile: Player) {
    val competition = model.competition ?: return
    val summary = competition.summary
    TextButton(onClick = { model.show(PingPongModel.Page.Competitions) }, enabled = !model.busy) {
        Text("Back to competitions")
    }
    Text(summary.name, style = MaterialTheme.typography.titleLarge)
    Text(summary.statusLabel)
    Text("Roster", style = MaterialTheme.typography.titleMedium)
    summary.roster.forEach { player ->
        Text(if (player.id == summary.organizer.id) "${player.displayName} · Organizer" else player.displayName)
    }
    OutlinedButton(onClick = model::refreshCompetition, enabled = !model.busy) {
        Text("Refresh competition")
    }
    if (summary.isOpen) {
        CompetitionGameForm(summary, model.busy, model::addCompetitionGame)
    }
    Text("Games", style = MaterialTheme.typography.titleMedium)
    if (competition.games.isEmpty()) Text("No games yet.")
    competition.games.forEach { game ->
        Card(
            onClick = { model.openCompetitionGame(game.id) },
            enabled = !model.busy,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(game.scores.joinToString(" vs ") { summary.playerName(it.playerId) })
                Text(game.scores.joinToString("–") { it.points.toString() }, style = MaterialTheme.typography.titleMedium)
                Text("${summary.result(game)} · To ${game.target}")
            }
        }
    }
    if (summary.isOpen && summary.organizer.id == profile.id) {
        EndCompetition(competition, model.busy, model::endCompetition)
    }
}

@Composable
private fun CompetitionGameForm(
    summary: CompetitionSummary,
    busy: Boolean,
    addGame: (CompetitionGameSetup) -> Unit,
) {
    var firstId by rememberSaveable(summary.id) { mutableStateOf("") }
    var secondId by rememberSaveable(summary.id) { mutableStateOf("") }
    var target by rememberSaveable(summary.id) { mutableStateOf(11) }
    val first = summary.roster.find { it.id == firstId }
    val second = summary.roster.find { it.id == secondId }
    Text("Add a game", style = MaterialTheme.typography.titleMedium)
    CompetitionPicker(
        label = "First player",
        selection = first?.displayName,
        options = summary.roster.filterNot { it.id == secondId },
        labelFor = Player::displayName,
        enabled = !busy,
        select = { firstId = it.id },
    )
    CompetitionPicker(
        label = "Second player",
        selection = second?.displayName,
        options = summary.roster.filterNot { it.id == firstId },
        labelFor = Player::displayName,
        enabled = !busy,
        select = { secondId = it.id },
    )
    CompetitionPicker(
        label = "Play to",
        selection = "$target points",
        options = listOf(11, 21),
        labelFor = { "$it points" },
        enabled = !busy,
        select = { target = it },
    )
    Button(
        onClick = {
            if (first != null && second != null && first.id != second.id) {
                addGame(CompetitionGameSetup(first.id, second.id, target))
            }
        },
        enabled = !busy && first != null && second != null && first.id != second.id,
    ) { Text("Add game") }
}

@Composable
private fun <T> CompetitionPicker(
    label: String,
    selection: String?,
    options: List<T>,
    labelFor: (T) -> String,
    enabled: Boolean,
    select: (T) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(onClick = { expanded = true }, enabled = enabled) {
            Text(if (selection == null) label else "$label · $selection")
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { option ->
                DropdownMenuItem(
                    text = { Text(labelFor(option)) },
                    onClick = {
                        expanded = false
                        select(option)
                    },
                    enabled = enabled,
                )
            }
        }
    }
}

@Composable
private fun EndCompetition(competition: Competition, busy: Boolean, end: () -> Unit) {
    var confirm by rememberSaveable(competition.summary.id) { mutableStateOf(false) }
    OutlinedButton(onClick = { confirm = true }, enabled = !busy) { Text("End competition") }
    if (confirm) {
        val unfinished = competition.games.count { it.status == CompetitionGameStatus.InProgress }
        AlertDialog(
            onDismissRequest = { confirm = false },
            title = { Text("End this competition?") },
            text = {
                Text(
                    when (unfinished) {
                        0 -> "Players won’t be able to add more games."
                        1 -> "The unfinished game will be marked Abandoned. Its score will be saved."
                        else -> "All $unfinished unfinished games will be marked Abandoned. Their scores will be saved."
                    },
                )
            },
            dismissButton = { TextButton(onClick = { confirm = false }) { Text("Keep open") } },
            confirmButton = {
                Button(
                    onClick = {
                        confirm = false
                        end()
                    },
                    enabled = !busy,
                ) { Text("End competition") }
            },
        )
    }
}

@Composable
internal fun CompetitionScoreboard(model: PingPongModel, profile: Player) {
    val summary = model.competition?.summary ?: return
    TextButton(onClick = model::backToCompetition, enabled = !model.busy) { Text("Back to competition") }
    Text("Scoreboard", style = MaterialTheme.typography.titleLarge)
    val game = model.competitionGame
    if (game == null) {
        Text("This game could not be found in the competition.")
        return
    }
    Text("To ${game.target} · Win by 2")
    val organizer = summary.organizer.id == profile.id
    val canScore = organizer && summary.isOpen && game.status == CompetitionGameStatus.InProgress
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        game.scores.forEach { score ->
            val name = summary.playerName(score.playerId)
            Card(Modifier.weight(1f)) {
                Column(
                    Modifier.fillMaxWidth().padding(12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(name, textAlign = TextAlign.Center)
                    Text(score.points.toString(), style = MaterialTheme.typography.displaySmall)
                    if (canScore) {
                        Button(
                            onClick = { model.awardCompetitionPoint(score.playerId) },
                            enabled = !model.busy && !model.canRetryPoint,
                            modifier = Modifier.fillMaxWidth().semantics { contentDescription = "Add one point for $name" },
                        ) { Text("+1") }
                    }
                }
            }
        }
    }
    Text(summary.result(game), Modifier.semantics {
        liveRegion = LiveRegionMode.Polite
        contentDescription = "${summary.result(game)}. Score ${game.scores.joinToString(" to ") { it.points.toString() }}."
    })
    if (model.savingPoint) Text("Saving point…")
    if (organizer && model.canRetryPoint && !model.savingPoint) {
        Button(onClick = model::retryCompetitionPoint, enabled = !model.busy) { Text("Retry point") }
    }
    if (summary.isOpen && game.status == CompetitionGameStatus.Finished) {
        Button(onClick = model::rematchCompetitionGame, enabled = !model.busy) { Text("Rematch") }
    }
    OutlinedButton(onClick = model::refreshCompetition, enabled = !model.busy) { Text("Refresh game") }
}

private val CompetitionSummary.statusLabel: String get() = if (isOpen) "Open" else "Ended"

private fun CompetitionSummary.playerName(id: String): String =
    roster.find { it.id == id }?.displayName ?: "Player"

private fun CompetitionSummary.result(game: CompetitionGame): String = when (game.status) {
    CompetitionGameStatus.Abandoned -> "Abandoned"
    CompetitionGameStatus.Finished -> "${playerName(requireNotNull(game.winnerId))} won"
    CompetitionGameStatus.InProgress -> if (game.tied) "Tied" else "In progress"
}
