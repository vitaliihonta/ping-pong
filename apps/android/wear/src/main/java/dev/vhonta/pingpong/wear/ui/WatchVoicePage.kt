package dev.vhonta.pingpong.wear.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import dev.vhonta.pingpong.scoreboard.WatchGame
import dev.vhonta.pingpong.wear.data.VoiceProvider

@Composable
internal fun WatchVoicePage(
    scoreboard: WatchScoreboardState,
    voice: WatchVoiceState,
    game: WatchGame,
    settings: VoiceSettings,
    onSettings: (VoiceSettings) -> Unit,
    aliases: Map<String, String>,
    onAlias: (String, String) -> Unit,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val canStart = scoreboard.voiceGame == game && scoreboard.canWrite
    var pendingPreview by remember { mutableStateOf<Boolean?>(null) }
    var chooseLanguage by remember { mutableStateOf(false) }
    var editAliases by remember { mutableStateOf(false) }

    fun start(preview: Boolean) {
        if (voice.start(game, settings, aliases, preview) && !preview) onBack()
    }

    val requestMic = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { allowed ->
        val preview = pendingPreview
        pendingPreview = null
        if (preview != null) {
            if (allowed) start(preview) else voice.permissionDenied()
        }
    }

    fun arm(preview: Boolean) {
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            start(preview)
        } else {
            pendingPreview = preview
            requestMic.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    ScalingLazyColumn(
        modifier = Modifier.fillMaxSize().clip(CircleShape),
        contentPadding = PaddingValues(horizontal = 32.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
        autoCentering = null,
    ) {
        if (voice.active) {
            item { StatusText(if (voice.preview) "Preview · scores stay unchanged" else "Voice armed") }
            item { ScoreButton("Stop voice", enabled = true, onClick = { voice.stop() }) }
            item { StatusText(voice.status ?: "Listening…") }
            voice.lastHeard?.let { heard -> item { StatusText("Heard “$heard”") } }
        } else {
            val status = voice.status ?: scoreboard.connection
            if (status != null) item { StatusText(status) }
            item { ScoreButton("Arm voice", canStart && pendingPreview == null) { arm(preview = false) } }
            item { ScoreButton("Preview commands", canStart && pendingPreview == null) { arm(preview = true) } }
            item { ScoreButton("Language", enabled = true, detail = settings.language.label) { chooseLanguage = !chooseLanguage } }
            if (chooseLanguage) {
                items(VoiceLanguage.entries.size) { index ->
                    val language = VoiceLanguage.entries[index]
                    ScoreButton(language.label, enabled = language != settings.language) {
                        onSettings(settings.copy(language = language))
                        chooseLanguage = false
                    }
                }
            }
            item {
                ScoreButton("Recognizer", enabled = true, detail = settings.provider.label) {
                    val other = if (settings.provider == VoiceProvider.Default) VoiceProvider.OnDevice else VoiceProvider.Default
                    onSettings(settings.copy(provider = other))
                }
            }
            item {
                ScoreButton("Say “Ping Pong” first", enabled = true, detail = if (settings.requirePrefix) "On" else "Off") {
                    onSettings(settings.copy(requirePrefix = !settings.requirePrefix))
                }
            }
            item {
                ScoreButton("Keep screen awake", enabled = true, detail = if (settings.keepScreenOn) "On" else "Off") {
                    onSettings(settings.copy(keepScreenOn = !settings.keepScreenOn))
                }
            }
            val players = scoreboard.snapshot?.players.orEmpty()
            if (players.isNotEmpty()) {
                item { ScoreButton("Spoken aliases", enabled = true) { editAliases = !editAliases } }
                if (editAliases) {
                    item { StatusText("Separate aliases and name forms with commas.") }
                    items(players.size, key = { players[it].id }) { index ->
                        val player = players[index]
                        AliasField(player.name, aliases[player.id].orEmpty()) { onAlias(player.id, it) }
                    }
                }
            }
            item { StatusText(settings.language.example) }
            item { StatusText("${settings.language.undo} / ${settings.language.redo}") }
        }
        item { ScoreButton("Scoreboard", enabled = true, onClick = onBack) }
    }
}

@Composable
private fun AliasField(player: String, alias: String, onChange: (String) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val style = MaterialTheme.typography.bodyMedium
    Column(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Text(player, style = MaterialTheme.typography.labelSmall)
        BasicTextField(
            value = alias,
            onValueChange = { onChange(it.take(160)) },
            modifier = Modifier.fillMaxWidth().semantics { contentDescription = "Spoken aliases for $player" },
            singleLine = true,
            textStyle = style.copy(color = colors.onSurface),
            cursorBrush = SolidColor(colors.primary),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
            decorationBox = { input ->
                Box(Modifier.fillMaxWidth().clip(CircleShape).background(colors.surfaceContainer).padding(10.dp)) {
                    if (alias.isEmpty()) Text("Add alias", style = style, color = colors.onSurfaceVariant)
                    input()
                }
            },
        )
    }
}
