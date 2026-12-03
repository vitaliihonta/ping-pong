package dev.vhonta.pingpong.mobile

import androidx.compose.foundation.Canvas
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.IconButton
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuAnchorType
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.provider.Settings
import kotlinx.coroutines.delay
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
internal fun Competitions(model: PingPongModel, profile: Player) {
    Text("Competitions", style = MaterialTheme.typography.titleLarge)
    model.players?.let {
        CreateCompetitionForm(
            it,
            profile.id,
            model.friendships.orEmpty().filterValues { status -> status == FriendshipStatus.Friends }.keys,
            model.busy,
            model::createCompetition,
        )
    }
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
                    StatusBadge(competition.badge)
                    Text(formatTime(competition.createdAt), style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}

@Composable
private fun CreateCompetitionForm(
    players: List<Player>,
    organizerId: String,
    friendIds: Set<String>,
    busy: Boolean,
    create: (String, List<String>) -> Unit,
) {
    var name by rememberSaveable(organizerId) { mutableStateOf("") }
    var choices by rememberSaveable(organizerId) { mutableStateOf(hashMapOf<String, Boolean>()) }
    fun isSelected(id: String) = choices[id] ?: (id == organizerId || id in friendIds)
    val selectedPlayers = players.filter { isSelected(it.id) }
    val (suggested, others) = players.partition { it.id in friendIds }
    val roster = selectedPlayers.map { it.id }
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
    val dateSuggestion = LocalDate.now().format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM))
    TextButton(onClick = { name = dateSuggestion }, enabled = !busy) { Text(dateSuggestion) }
    if (selectedPlayers.size >= 2) {
        val first = selectedPlayers[0].displayName
        val second = selectedPlayers[1].displayName
        val suggestion = if (selectedPlayers.size == 2) "$first vs $second"
            else "$first, $second +${selectedPlayers.size - 2}"
        TextButton(onClick = { name = suggestion }, enabled = !busy) { Text(suggestion) }
    }
    Text("Choose at least two players")
    for ((label, group) in listOf("Suggested friends" to suggested, "Other players" to others)) {
        if (group.isEmpty()) continue
        if (suggested.isNotEmpty()) Text(label, style = MaterialTheme.typography.labelLarge)
        group.forEach { player ->
            val checked = isSelected(player.id)
            Row(
                modifier = Modifier.fillMaxWidth().toggleable(
                    value = checked,
                    enabled = !busy,
                    role = Role.Checkbox,
                    onValueChange = { select ->
                        choices = HashMap(choices).apply { put(player.id, select) }
                    },
                ).padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Checkbox(checked = checked, onCheckedChange = null, enabled = !busy)
                Text(player.displayName)
            }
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
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        IconButton(
            onClick = { model.show(PingPongModel.Page.Competitions) },
            modifier = Modifier.semantics { contentDescription = "Back to competitions" },
            enabled = !model.busy,
        ) {
            Text("←", Modifier.clearAndSetSemantics {}, style = MaterialTheme.typography.headlineSmall)
        }
        TextButton(onClick = model::refreshCompetition, enabled = !model.busy) { Text("Refresh") }
    }
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(summary.name, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
        StatusBadge(summary.badge)
    }
    if (summary.isOpen) {
        CompetitionGameForm(summary, model.busy, model::addCompetitionGame)
    }
    Text("Roster", style = MaterialTheme.typography.titleMedium)
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            summary.roster.forEach { player ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PlayerAvatar(model, player)
                    Text(if (player.id == summary.organizer.id) "${player.displayName} · Organizer" else player.displayName)
                }
            }
        }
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
                game.scores.forEach { score ->
                    val player = summary.scoringPlayer(score.playerId)
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        PlayerAvatar(model, player)
                        Text(player.displayName, Modifier.weight(1f))
                        Text(score.points.toString(), style = MaterialTheme.typography.titleMedium)
                    }
                }
                StatusBadge(game.status.badge)
                Text("First to ${game.target}")
                if (game.status == CompetitionGameStatus.Finished) Text(summary.result(game))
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
    val fixedPair = summary.roster.size == 2
    val first = if (fixedPair) summary.roster[0] else summary.roster.find { it.id == firstId }
    val second = if (fixedPair) summary.roster[1] else summary.roster.find { it.id == secondId }
    Card(Modifier.fillMaxWidth()) {
        Column(
            Modifier.padding(UchihaTokens.spaceLarge.dp),
            verticalArrangement = Arrangement.spacedBy(UchihaTokens.spaceSmall.dp),
        ) {
            Text("Add a game", style = MaterialTheme.typography.titleMedium)
            if (fixedPair) {
                Text(summary.roster.joinToString(" vs ") { it.displayName })
            } else {
                CompetitionPicker(
                    label = "First player",
                    selection = first?.displayName.orEmpty(),
                    options = summary.roster.filterNot { it.id == secondId },
                    enabled = !busy,
                    select = { firstId = it.id },
                )
                CompetitionPicker(
                    label = "Second player",
                    selection = second?.displayName.orEmpty(),
                    options = summary.roster.filterNot { it.id == firstId },
                    enabled = !busy,
                    select = { secondId = it.id },
                )
            }
            Text("Play to", style = MaterialTheme.typography.labelLarge)
            val targets = listOf(11, 21)
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                targets.forEachIndexed { index, points ->
                    SegmentedButton(
                        selected = target == points,
                        onClick = { target = points },
                        enabled = !busy,
                        shape = SegmentedButtonDefaults.itemShape(index, targets.size),
                    ) { Text("$points points") }
                }
            }
            Button(
                onClick = {
                    if (first != null && second != null && first.id != second.id) {
                        addGame(CompetitionGameSetup(first.id, second.id, target))
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                enabled = !busy && first != null && second != null && first.id != second.id,
            ) { Text("Start game") }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CompetitionPicker(
    label: String,
    selection: String,
    options: List<Player>,
    enabled: Boolean,
    select: (Player) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(
        expanded = enabled && expanded,
        onExpandedChange = { expanded = it && enabled },
        modifier = Modifier.fillMaxWidth(),
    ) {
        OutlinedTextField(
            value = selection,
            onValueChange = {},
            label = { Text(label) },
            readOnly = true,
            singleLine = true,
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = enabled && expanded) },
            enabled = enabled,
            modifier = Modifier.fillMaxWidth()
                .menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable, enabled),
        )
        ExposedDropdownMenu(expanded = enabled && expanded, onDismissRequest = { expanded = false }) {
            options.forEach { player ->
                DropdownMenuItem(
                    text = { Text(player.displayName) },
                    onClick = {
                        expanded = false
                        select(player)
                    },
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
    val game = model.competitionGame
    if (game == null) {
        Text("This game could not be found in the competition.")
        return
    }
    val organizer = summary.organizer.id == profile.id
    val canScore = organizer && summary.isOpen && game.status == CompetitionGameStatus.InProgress
    var confirmAbandon by rememberSaveable(game.id) { mutableStateOf(false) }
    var sawLive by rememberSaveable(game.id) {
        mutableStateOf(game.status == CompetitionGameStatus.InProgress)
    }
    var celebrated by rememberSaveable(game.id) { mutableStateOf(false) }
    LaunchedEffect(game.id, game.status) {
        if (game.status == CompetitionGameStatus.InProgress) sawLive = true
    }

    val scoreDescription = game.scores.joinToString(" to ") { it.points.toString() }
    if (game.status != CompetitionGameStatus.InProgress) {
        StatusBadge(game.status.badge, Modifier.semantics {
            liveRegion = LiveRegionMode.Polite
            contentDescription = "${game.status.badge.label}. ${summary.result(game)}. Score $scoreDescription."
        })
    }
    Text("First to ${game.target} · Win by 2", style = MaterialTheme.typography.titleMedium)
    GameClock(game)
    val largeText = LocalDensity.current.fontScale >= 1.4f
    if (largeText) {
        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            game.scores.forEach { score ->
                ScorePanel(model, summary, game, score, canScore, sawLive && !celebrated, { celebrated = true }, Modifier.fillMaxWidth())
            }
        }
    } else {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            game.scores.forEach { score ->
                ScorePanel(model, summary, game, score, canScore, sawLive && !celebrated, { celebrated = true }, Modifier.weight(1f))
            }
        }
    }
    val totalPoints = game.scores.sumOf { it.points }
    val reminderInterval = if (game.target == 11) 2 else 5
    if (game.status == CompetitionGameStatus.InProgress && totalPoints > 0 && totalPoints % reminderInterval == 0L) {
        Surface(
            color = Color(UchihaTokens.live),
            contentColor = Color(UchihaTokens.liveText),
            shape = MaterialTheme.shapes.small,
            modifier = Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
        ) {
            Text("Switch hands", Modifier.padding(12.dp), fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        }
    }
    if (game.tied) Text("Tied")
    if (model.savingPoint) Text("Saving point…")
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        if (organizer && model.canRetryPoint && !model.savingPoint && canScore) {
            Button(onClick = model::retryCompetitionPoint, enabled = !model.busy) { Text("Retry point") }
        }
        if (canScore) {
            Button(
                onClick = { confirmAbandon = true },
                enabled = !model.busy,
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
            ) { Text("Abandon game") }
        }
        if (organizer && summary.isOpen && game.status == CompetitionGameStatus.Finished) {
            Button(onClick = model::rematchCompetitionGame, enabled = !model.busy) { Text("Rematch") }
        }
        OutlinedButton(onClick = model::refreshCompetition, enabled = !model.busy) { Text("Refresh game") }
    }
    if (confirmAbandon && canScore) {
        AlertDialog(
            onDismissRequest = { confirmAbandon = false },
            title = { Text("Abandon this game?") },
            text = { Text("The score and elapsed time will be saved. Other games can continue.") },
            dismissButton = { TextButton(onClick = { confirmAbandon = false }) { Text("Keep playing") } },
            confirmButton = {
                Button(
                    onClick = {
                        confirmAbandon = false
                        model.abandonCompetitionGame()
                    },
                    enabled = !model.busy,
                ) { Text("Abandon game") }
            },
        )
    }
}

@Composable
private fun GameClock(game: CompetitionGame) {
    var now by remember(game.id) { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(game.id, game.status) {
        while (game.status == CompetitionGameStatus.InProgress) {
            now = System.currentTimeMillis()
            delay(250)
        }
    }
    val start = remember(game.createdAt) { parseTime(game.createdAt) }
    val stop = if (game.status == CompetitionGameStatus.InProgress) now else remember(game.endedAt) { parseTime(game.endedAt) }
    if (start == null || stop == null) {
        Text("Duration unavailable", style = MaterialTheme.typography.bodySmall)
        return
    }
    val elapsed = ((stop - start).coerceAtLeast(0L)) / 1000
    val time = String.format(Locale.ROOT, "%02d:%02d", elapsed / 60, elapsed % 60)
    SurfaceClock(time, game.status == CompetitionGameStatus.InProgress)
}

@Composable
private fun SurfaceClock(time: String, running: Boolean) {
    val state = if (running) "running" else "stopped"
    Surface(
        color = Color(if (running) UchihaTokens.live else UchihaTokens.abandoned),
        contentColor = Color(if (running) UchihaTokens.liveText else UchihaTokens.abandonedText),
        shape = MaterialTheme.shapes.small,
        modifier = Modifier.semantics { contentDescription = "Elapsed game time, $state: $time" },
    ) {
        Text(time, Modifier.padding(horizontal = 12.dp, vertical = 4.dp), fontSize = UchihaTokens.typeTimer.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ScorePanel(
    model: PingPongModel,
    summary: CompetitionSummary,
    game: CompetitionGame,
    score: CompetitionScore,
    canScore: Boolean,
    animateWinner: Boolean,
    onCelebrated: () -> Unit,
    modifier: Modifier,
) {
    val player = summary.scoringPlayer(score.playerId)
    val won = game.status == CompetitionGameStatus.Finished && game.winnerId == player.id
    val dimmed = game.status == CompetitionGameStatus.Finished && !won
    val opacity by animateFloatAsState(
        targetValue = if (dimmed) 0.42f else 1f,
        animationSpec = tween(450),
        label = "Runner-up fade",
    )
    Card(
        modifier = modifier.alpha(opacity),
        colors = CardDefaults.cardColors(containerColor = playerTint(player.displayName)),
    ) {
        Column(
            Modifier.fillMaxWidth().padding(UchihaTokens.spaceMedium.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(UchihaTokens.spaceSmall.dp),
        ) {
            PlayerAvatar(model, player, 44.dp)
            Text(
                player.displayName,
                fontSize = UchihaTokens.typePlayer.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                style = MaterialTheme.typography.titleLarge.copy(lineBreak = LineBreak.Heading),
            )
            Box(Modifier.fillMaxWidth().sizeIn(minHeight = 86.dp), contentAlignment = Alignment.Center) {
                if (won) VictoryHalo(Modifier.matchParentSize(), animateWinner, onCelebrated)
                Text(
                    score.points.toString(), fontSize = UchihaTokens.typeScore.sp, fontWeight = FontWeight.Bold,
                    modifier = if (won) Modifier.semantics { contentDescription = "Winner, ${score.points} points" } else Modifier,
                )
            }
            if (canScore) {
                Button(
                    onClick = { model.awardCompetitionPoint(score.playerId) },
                    enabled = !model.busy && !model.canRetryPoint,
                    modifier = Modifier.semantics { contentDescription = "Add one point for ${player.displayName}" },
                ) { Text("+1 point") }
            }
        }
    }
}

@Composable
private fun VictoryHalo(modifier: Modifier, animate: Boolean, onCelebrated: () -> Unit) {
    val context = LocalContext.current
    val progress = remember { Animatable(if (animate) 0f else 1f) }
    LaunchedEffect(animate) {
        val scale = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f)
        if (animate && scale > 0f) {
            repeat(3) {
                progress.snapTo(0f)
                progress.animateTo(1f, tween(durationMillis = 950))
            }
        } else {
            progress.snapTo(1f)
        }
        if (animate) onCelebrated()
    }
    Canvas(modifier) {
        val spread = progress.value
        for (index in 0 until 10) {
            val angle = index * (2 * PI / 10)
            val distance = if (index % 2 == 0) 0.47f else 0.36f
            val offset = Offset(
                cos(angle).toFloat() * size.width * distance,
                sin(angle).toFloat() * size.height * distance,
            ) * spread
            drawCircle(
                color = Color(if (index % 2 == 0) UchihaTokens.action else UchihaTokens.rose),
                radius = (4f - spread * 1.6f).dp.toPx(),
                center = center + offset,
                alpha = if (spread < 0.12f) spread / 0.12f else 1f - 0.38f * spread,
            )
        }
    }
}

private fun parseTime(value: String?): Long? =
    value?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() }

private val CompetitionSummary.badge: UchihaStatus get() = if (isOpen) UchihaStatus.Open else UchihaStatus.Ended

private fun CompetitionSummary.scoringPlayer(id: String): Player =
    roster.find { it.id == id } ?: Player(id, "Player")

private fun CompetitionSummary.result(game: CompetitionGame): String = when (game.status) {
    CompetitionGameStatus.Abandoned -> "Abandoned"
    CompetitionGameStatus.Finished -> "${scoringPlayer(requireNotNull(game.winnerId)).displayName} won"
    CompetitionGameStatus.InProgress -> if (game.tied) "Tied" else "In progress"
}
