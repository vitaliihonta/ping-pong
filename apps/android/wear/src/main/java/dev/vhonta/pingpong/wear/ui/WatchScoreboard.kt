package dev.vhonta.pingpong.wear.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import dev.vhonta.pingpong.scoreboard.WatchCommandKind

@Composable
internal fun WatchScoreboard(state: WatchScoreboardState) {
    val game = state.selected
    val snapshot = state.snapshot
    val invitation = state.invitation
    val connection = state.connection
    BackHandler(enabled = game != null, onBack = state::showOffers)

    key(game) {
        ScalingLazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 24.dp, vertical = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
            autoCentering = null,
        ) {
            if (connection != null) item { StatusText(connection) }
            if (game == null) {
                val created = state.created
                val pending = state.pendingGame
                if (connection == null && created == null && invitation == null && pending == null) {
                    item { StatusText("No paired games") }
                }
                if (created != null && connection == null) {
                    item { StatusText("Game you started") }
                    item { ScoreButton("View game", enabled = !state.busy) { state.select(created) } }
                }
                if (invitation != null && (connection == null || invitation.game == null)) {
                    item { StatusText(invitation.name?.let { "Invitation to $it" } ?: "Game invitation") }
                    if (invitation.game != null && connection == null) {
                        item { ScoreButton("View game", enabled = !state.busy) { state.select(invitation.game) } }
                    }
                    item { ScoreButton("Open on phone", enabled = !state.busy) { state.openOnPhone(invitation) } }
                }
                if (connection == null && pending != null && pending != created && pending != invitation?.game) {
                    item { ScoreButton("Resume score change", enabled = !state.busy) { state.select(pending) } }
                }
            } else {
                if (snapshot != null) {
                    snapshot.players.forEach { player ->
                        item(key = player.id) {
                            if (snapshot.canScore && state.pendingGame == null) {
                                Button(
                                    onClick = { state.award(snapshot, player.id) },
                                    modifier = Modifier.fillMaxWidth(),
                                    enabled = state.canWrite,
                                    label = { Text("${player.name}  ${player.score}") },
                                    secondaryLabel = { Text("+1") },
                                )
                            } else {
                                Text("${player.name}  ${player.score}", style = MaterialTheme.typography.titleMedium)
                            }
                        }
                    }
                    snapshot.result?.let { result -> item { StatusText(result) } }
                    if (!snapshot.organizer) item { StatusText("View only") }
                    if (state.pendingGame == game) {
                        item { ScoreButton("Retry same action", state.canRetry, state::retry) }
                    } else {
                        state.correctionTarget(snapshot, WatchCommandKind.Undo)?.let { target ->
                            item { ScoreButton("Undo · ${target.label}", state.canWrite) { state.correct(snapshot, WatchCommandKind.Undo) } }
                        }
                        state.correctionTarget(snapshot, WatchCommandKind.Redo)?.let { target ->
                            item { ScoreButton("Redo · ${target.label}", state.canWrite) { state.correct(snapshot, WatchCommandKind.Redo) } }
                        }
                    }
                }
                if (invitation != null && invitation.game == game && connection == null) {
                    item { ScoreButton("Open on phone", enabled = !state.busy) { state.openOnPhone(invitation) } }
                }
                item { ScoreButton("Games", enabled = !state.busy, onClick = state::showOffers) }
            }
            state.feedback?.let { feedback -> item { StatusText(feedback) } }
        }
    }
}

@Composable
private fun StatusText(text: String) {
    Text(
        text, textAlign = TextAlign.Center,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
    )
}

@Composable
private fun ScoreButton(label: String, enabled: Boolean, onClick: () -> Unit) {
    FilledTonalButton(onClick = onClick, enabled = enabled, modifier = Modifier.fillMaxWidth()) {
        Text(label, textAlign = TextAlign.Center)
    }
}
