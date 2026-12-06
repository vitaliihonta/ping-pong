package dev.vhonta.pingpong.wear.ui

import android.os.Build
import android.speech.SpeechRecognizer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import dev.vhonta.pingpong.scoreboard.WatchCommandKind
import dev.vhonta.pingpong.scoreboard.WatchGame
import dev.vhonta.pingpong.wear.data.SpeechTurn
import dev.vhonta.pingpong.wear.data.VoiceProvider
import dev.vhonta.pingpong.wear.data.VoiceUnavailable
import dev.vhonta.pingpong.wear.data.WatchSpeechRecognizer
import dev.vhonta.pingpong.wear.data.speechErrorMessage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

internal data class VoiceSettings(
    val language: VoiceLanguage = VoiceLanguage.English,
    val provider: VoiceProvider = VoiceProvider.Default,
    val requirePrefix: Boolean = false,
    val keepScreenOn: Boolean = true,
)

internal class WatchVoiceState(
    private val scope: CoroutineScope,
    private val scoreboard: WatchScoreboardState,
    private val speech: WatchSpeechRecognizer,
    private val isWatchLocked: () -> Boolean,
) {
    private class Session(val game: WatchGame, val settings: VoiceSettings, val preview: Boolean)

    private var session by mutableStateOf<Session?>(null)
    private var listening: Job? = null
    val active get() = session != null
    val preview get() = session?.preview == true
    val keepScreenOn get() = session?.settings?.keepScreenOn == true
    var status by mutableStateOf<String?>(null)
        private set
    var lastHeard by mutableStateOf<String?>(null)
        private set

    init {
        scope.launch {
            snapshotFlow { scoreboard.voiceGame }.collect { game ->
                val current = session
                if (current != null && current.game != game) stop(unavailable(current.game))
            }
        }
        scope.launch {
            snapshotFlow { scoreboard.selected }.collect {
                if (session == null) {
                    status = null
                    lastHeard = null
                }
            }
        }
    }

    fun permissionDenied() {
        status = "Allow microphone access in Settings to use voice scoring."
    }

    fun start(game: WatchGame, settings: VoiceSettings, aliases: Map<String, String>, preview: Boolean): Boolean {
        if (active) return false
        val saved = scoreboard.snapshot
        if (saved == null || scoreboard.voiceGame != game || !scoreboard.canWrite || isWatchLocked()) {
            status = unavailable(game)
            return false
        }

        val current = Session(game, settings, preview)
        val commands = VoiceCommands(settings.language, saved.players, aliases, settings.requirePrefix)
        session = current
        status = "Checking ${settings.provider.label.lowercase()} recognition…"
        lastHeard = null
        listening = scope.launch {
            try {
                val request = speech.prepare(settings.provider, settings.language.tag)
                status = null
                var serviceRetries = 0
                while (session === current && scoreboard.voiceGame == game && !isWatchLocked()) {
                    val result = speech.listen(settings.provider, request)
                    if (session !== current || scoreboard.voiceGame != game || isWatchLocked()) break
                    if (result !is SpeechTurn.Failed) serviceRetries = 0
                    when (result) {
                        is SpeechTurn.Final -> {
                            val command = commands.resolve(result.transcripts)
                            if (preview) lastHeard = result.transcripts.firstOrNull()?.take(120)
                            status = when {
                                command == null -> "Command unclear. Try again with a distinct name."
                                preview -> when (command.kind) {
                                    WatchCommandKind.Point -> "+1 for ${saved.players.first { it.id == command.playerId }.name}"
                                    WatchCommandKind.Undo -> "Undo point"
                                    WatchCommandKind.Redo -> "Redo point"
                                }
                                scoreboard.submitVoice(game, command) -> null
                                !scoreboard.canWrite -> "Score is updating. Try the command again."
                                else -> "Score change unavailable."
                            }
                        }
                        SpeechTurn.Unclear -> status = "Command unclear. Try again with a distinct name."
                        SpeechTurn.Idle -> delay(250L)
                        is SpeechTurn.Failed -> {
                            if (!canRestart(result.code) || serviceRetries >= 2) {
                                throw VoiceUnavailable(speechErrorMessage(result.code))
                            }
                            serviceRetries++
                            delay(500L)
                        }
                    }
                }
                if (session === current) status = unavailable(game)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: VoiceUnavailable) {
                status = failure.message
            } catch (_: SecurityException) {
                permissionDenied()
            } catch (_: RuntimeException) {
                status = "Could not start speech recognition. Try another recognizer."
            } finally {
                if (session === current) {
                    session = null
                    listening = null
                }
            }
        }
        return true
    }

    fun stop(message: String = "Voice off") {
        if (!active) return
        session = null
        listening?.cancel()
        listening = null
        lastHeard = null
        status = message
    }

    private fun unavailable(game: WatchGame) = when {
        scoreboard.selected != game -> "Voice stopped when the game or account changed."
        isWatchLocked() -> "Voice stopped while the watch is locked."
        scoreboard.connection != null && scoreboard.voiceGame == null -> scoreboard.connection.orEmpty()
        scoreboard.voiceGame == null -> "Voice is unavailable for this game."
        else -> "Wait for the score to refresh before starting voice."
    }
}

private fun canRestart(code: Int): Boolean = code == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ||
    (Build.VERSION.SDK_INT >= 31 && code == SpeechRecognizer.ERROR_SERVER_DISCONNECTED)
