package dev.vhonta.pingpong.wear.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.key
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.pager.VerticalPager
import androidx.wear.compose.foundation.pager.rememberPagerState
import androidx.wear.compose.material3.AnimatedPage
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.PagerScaffoldDefaults
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.VerticalPageIndicator
import dev.vhonta.pingpong.scoreboard.WatchCommandKind
import dev.vhonta.pingpong.scoreboard.WatchGame
import dev.vhonta.pingpong.scoreboard.WatchPlayer
import dev.vhonta.pingpong.scoreboard.WatchSnapshot
import dev.vhonta.pingpong.theme.UchihaTokens
import kotlinx.coroutines.launch

@Composable
internal fun WatchScoreboard(state: WatchScoreboardState, voice: WatchVoiceState) {
    val game = state.selected
    key(game) {
        if (game == null) {
            WatchGameOffers(state)
        } else {
            BackHandler { state.showOffers() }
            WatchGamePages(game, state, voice)
        }
    }
}

@Composable
private fun WatchGameOffers(state: WatchScoreboardState) {
    val connection = state.connection
    val created = state.created
    val pending = state.pendingGame
    val invitation = state.invitation

    ScalingLazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 24.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
        autoCentering = null,
    ) {
        if (connection != null) item { StatusText(connection) }
        if (connection == null && created == null && invitation == null && pending == null) {
            item { StatusText("No paired games") }
        }
        if (created != null && connection == null) {
            item { StatusText("Game you started") }
            item { ScoreButton("View game", enabled = !state.busy, prominent = true) { state.select(created) } }
        }
        if (invitation != null && (connection == null || invitation.game == null)) {
            item { StatusText(invitation.name?.let { "Invitation to $it" } ?: "Game invitation") }
            if (invitation.game != null && connection == null) {
                item { ScoreButton("View game", enabled = !state.busy, prominent = true) { state.select(invitation.game) } }
            }
            item { ScoreButton("Open on phone", enabled = !state.busy) { state.openOnPhone(invitation) } }
        }
        if (connection == null && pending != null && pending != created && pending != invitation?.game) {
            item { ScoreButton("Resume score change", enabled = !state.busy) { state.select(pending) } }
        }
        state.feedback?.let { feedback -> item { StatusText(feedback) } }
    }
}

@Composable
private fun WatchGamePages(game: WatchGame, state: WatchScoreboardState, voice: WatchVoiceState) {
    val pagerState = rememberPagerState(pageCount = { 2 })
    val scope = rememberCoroutineScope()
    val armVoice = rememberVoiceArm(voice, game) { scope.launch { pagerState.scrollToPage(0) } }
    val snapshot = state.snapshot

    Box(modifier = Modifier.fillMaxSize()) {
        VerticalPager(
            state = pagerState,
            flingBehavior = PagerScaffoldDefaults.snapWithSpringFlingBehavior(state = pagerState),
        ) { page ->
            AnimatedPage(pageIndex = page, pagerState = pagerState) {
                if (page == 0) {
                    if (snapshot == null) {
                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            StatusText(state.connection ?: "Loading game…", Modifier.fillMaxWidth(0.7f))
                        }
                    } else {
                        PointsPage(snapshot, state, voice)
                    }
                } else {
                    ManagementPage(game, snapshot, state, voice, armVoice)
                }
            }
        }
        VerticalPageIndicator(pagerState = pagerState, modifier = Modifier.align(Alignment.CenterEnd))
    }
}

@Composable
private fun PointsPage(snapshot: WatchSnapshot, state: WatchScoreboardState, voice: WatchVoiceState) {
    // The viewer is either the game's organizer or its opponent. Keep their sides fixed on both watches.
    val viewerIndex = snapshot.players.indexOfFirst { it.id == snapshot.game.accountId }
    val expectedViewerIndex = if (snapshot.organizer) 0 else 1
    val players = if (viewerIndex >= 0 && viewerIndex != expectedViewerIndex) {
        snapshot.players.asReversed()
    } else {
        snapshot.players
    }
    val colors = MaterialTheme.colorScheme

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Box(Modifier.fillMaxSize().clip(CircleShape).voiceRing(voice.activity)) {
            Row(Modifier.fillMaxSize()) {
                players.forEachIndexed { index, player ->
                    PlayerHalf(
                        player = player,
                        background = if (index == 0) colors.primary else colors.background,
                        foreground = if (index == 0) colors.onPrimary else colors.onBackground,
                        modifier = Modifier.weight(1f),
                        showPointControl = snapshot.canScore,
                        enabled = state.canWrite,
                        onPoint = { state.award(snapshot, player.id) },
                    )
                }
            }
        }
    }
}

private fun Modifier.voiceRing(activity: VoiceActivity?): Modifier {
    if (activity == null) return this
    return semantics {
        stateDescription = activity.description
        liveRegion = LiveRegionMode.Polite
    }.drawWithContent {
        drawContent()
        val color = when (activity) {
            VoiceActivity.Listening -> UchihaTokens.open
            VoiceActivity.Recording -> UchihaTokens.live
            VoiceActivity.Waiting -> UchihaTokens.finished
        }
        val pattern = when (activity) {
            VoiceActivity.Listening -> PathEffect.dashPathEffect(floatArrayOf(3.dp.toPx(), 5.dp.toPx()))
            VoiceActivity.Recording -> null
            VoiceActivity.Waiting -> PathEffect.dashPathEffect(floatArrayOf(16.dp.toPx(), 6.dp.toPx()))
        }
        drawCircle(
            color = Color(color),
            radius = size.minDimension / 2 - 6.dp.toPx(),
            style = Stroke(width = 3.dp.toPx(), pathEffect = pattern),
        )
    }
}

@Composable
private fun PlayerHalf(
    player: WatchPlayer,
    background: Color,
    foreground: Color,
    modifier: Modifier,
    showPointControl: Boolean,
    enabled: Boolean,
    onPoint: () -> Unit,
) {
    val input = if (showPointControl) {
        Modifier.clickable(
            enabled = enabled,
            role = Role.Button,
            onClickLabel = "Add one point for ${player.name}",
            onClick = onPoint,
        )
    } else {
        Modifier
    }
    val score = player.score.toString()

    Column(
        modifier = modifier.fillMaxSize().background(background).then(input).padding(horizontal = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text(
            player.name, color = foreground, style = MaterialTheme.typography.labelMedium,
            textAlign = TextAlign.Center, minLines = 2, maxLines = 2, overflow = TextOverflow.Ellipsis,
        )
        Text(
            score, color = foreground, textAlign = TextAlign.Center, maxLines = 1,
            style = if (score.length <= 2) MaterialTheme.typography.displayLarge else MaterialTheme.typography.displaySmall,
        )
        if (showPointControl) {
            Text("+1", color = foreground.copy(alpha = if (enabled) 1f else 0.5f), style = MaterialTheme.typography.titleSmall)
        }
    }
}

@Composable
private fun ManagementPage(
    game: WatchGame,
    snapshot: WatchSnapshot?,
    state: WatchScoreboardState,
    voice: WatchVoiceState,
    armVoice: (Boolean) -> Unit,
) {
    val invitation = state.invitation
    val connection = state.connection
    ScalingLazyColumn(
        modifier = Modifier.fillMaxSize().clip(CircleShape),
        contentPadding = PaddingValues(horizontal = 32.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically),
        autoCentering = null,
    ) {
        if (snapshot?.organizer == true) {
            if (voice.active) {
                item { ScoreButton("Stop voice", enabled = true, prominent = true) { voice.stop() } }
                item { StatusText(if (voice.preview) "Preview · scores stay unchanged" else "Voice armed") }
            } else {
                val canArm = state.voiceGame == game && state.canWrite
                item {
                    ScoreButton("Arm voice", canArm, detail = "Cloudflare transcription", prominent = true) {
                        armVoice(false)
                    }
                }
                item { ScoreButton("Preview commands", canArm) { armVoice(true) } }
            }
            voice.status?.let { status -> item { StatusText(status) } }
            voice.lastHeard?.let { heard -> item { StatusText("Heard “$heard”") } }
        }
        if (snapshot != null) {
            if (state.pendingGame == game) {
                item { ScoreButton("Retry same action", state.canRetry, onClick = state::retry) }
            } else {
                if (snapshot.canFinish) {
                    item { ScoreButton("Finish", state.canWrite, prominent = true) { state.finish(snapshot) } }
                }
                state.correctionTarget(snapshot, WatchCommandKind.Undo)?.let { target ->
                    item {
                        ScoreButton("Undo", state.canWrite, detail = target.label) {
                            state.correct(snapshot, WatchCommandKind.Undo)
                        }
                    }
                }
                state.correctionTarget(snapshot, WatchCommandKind.Redo)?.let { target ->
                    item {
                        ScoreButton("Redo", state.canWrite, detail = target.label) {
                            state.correct(snapshot, WatchCommandKind.Redo)
                        }
                    }
                }
            }
        }
        if (invitation != null && invitation.game == game && connection == null) {
            item { ScoreButton("Open on phone", enabled = !state.busy) { state.openOnPhone(invitation) } }
        }
        item { ScoreButton("Games", enabled = !state.busy, onClick = state::showOffers) }
        snapshot?.result?.let { result -> item { StatusText(result) } }
        if (connection != null) item { StatusText(connection) }
        state.feedback?.let { feedback -> item { StatusText(feedback) } }
    }
}

@Composable
internal fun StatusText(text: String, modifier: Modifier = Modifier) {
    Text(
        text, textAlign = TextAlign.Center,
        modifier = modifier.semantics { liveRegion = LiveRegionMode.Polite },
    )
}

@Composable
internal fun ScoreButton(
    label: String,
    enabled: Boolean,
    detail: String? = null,
    prominent: Boolean = false,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.small,
        colors = ButtonDefaults.buttonColors(
            containerColor = if (prominent) colors.primary else colors.surfaceContainer,
            contentColor = if (prominent) colors.onPrimary else colors.onSurface,
            disabledContainerColor = colors.onBackground.copy(alpha = 0.12f),
            disabledContentColor = colors.onBackground.copy(alpha = 0.65f),
        ),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
    ) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(label, textAlign = TextAlign.Center)
            if (detail != null) {
                Text(
                    detail, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center,
                    maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
