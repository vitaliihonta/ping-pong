package dev.vhonta.pingpong.wear.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import dev.vhonta.pingpong.scoreboard.WatchGame
import dev.vhonta.pingpong.wear.data.WatchAudioCapture
import dev.vhonta.pingpong.wear.data.WatchCapture
import dev.vhonta.pingpong.wear.data.WatchVoicePhoneClient
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

internal enum class VoiceActivity(val description: String) {
    Listening("Listening for a command"),
    Recording("Recording a command"),
    Waiting("Waiting for a response"),
    Failed("Voice command failed. Try again."),
    Unconfirmed("Save unconfirmed. Check the score."),
}

internal class WatchVoiceState(
    private val scope: CoroutineScope,
    private val scoreboard: WatchScoreboardState,
    private val capture: WatchAudioCapture,
    private val phone: WatchVoicePhoneClient,
    private val isWatchLocked: () -> Boolean,
    private val suppressCapture: () -> Boolean,
    private val onSaved: () -> Unit,
    private val onTryAgain: () -> Unit,
) {
    private class Session(
        val game: WatchGame,
        val phoneId: String,
        val preview: Boolean,
    ) {
        val id = UUID.randomUUID().toString()
        var historyVersion = 0L
        var request: Job? = null
        var captureActivity by mutableStateOf<VoiceActivity?>(null)
        var waiting by mutableStateOf(false)
    }

    private var session by mutableStateOf<Session?>(null)
    private var listening: Job? = null
    private var feedbackActivity by mutableStateOf<VoiceActivity?>(null)
    private var feedbackTimer: Job? = null
    val active get() = session != null
    val preview get() = session?.preview == true
    val activity get() = if (session?.waiting == true) VoiceActivity.Waiting
        else feedbackActivity ?: session?.captureActivity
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
                    clearFeedback()
                    status = null
                    lastHeard = null
                }
            }
        }
    }

    fun permissionDenied() {
        status = "Allow microphone access in Settings to use voice scoring."
    }

    fun start(game: WatchGame, preview: Boolean): Boolean {
        if (active) return false
        val phoneId = scoreboard.voicePhoneId
        if (phoneId == null || scoreboard.voiceGame != game || !scoreboard.canWrite || isWatchLocked()) {
            status = unavailable(game)
            return false
        }

        val current = Session(game, phoneId, preview)
        clearFeedback()
        session = current
        status = "Opening microphone…"
        lastHeard = null
        listening = scope.launch {
            try {
                coroutineScope {
                    launch {
                        while (isCurrent(current)) delay(500L)
                        if (session === current) stop(unavailable(game))
                    }
                    capture.listen(suppressCapture) { event -> if (isCurrent(current)) onCapture(current, event) }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: SecurityException) {
                stop("Allow microphone access to use voice scoring.")
            } catch (_: Exception) {
                stop("Could not capture speech from the watch microphone.")
                retryFeedback(current)
            }
        }
        return true
    }

    private fun onCapture(current: Session, event: WatchCapture) {
        when (event) {
            WatchCapture.Ready -> {
                current.captureActivity = VoiceActivity.Listening
                if (feedbackActivity == null) status = "Listening…"
            }
            WatchCapture.Speech -> {
                clearFeedback()
                current.captureActivity = VoiceActivity.Recording
                current.historyVersion = scoreboard.snapshot?.historyVersion ?: 0L
                if (current.request?.isActive != true) status = "Speech detected…"
            }
            WatchCapture.Discarded -> {
                current.captureActivity = VoiceActivity.Listening
                if (current.request?.isActive != true) {
                    status = "Say one short command at a time."
                    retryFeedback(current)
                }
            }
            is WatchCapture.Clip -> {
                current.captureActivity = VoiceActivity.Listening
                if (current.request?.isActive == true) {
                    status = "Still processing. Try the command again."
                    return
                }
                val version = current.historyVersion
                current.waiting = true
                current.request = scope.launch {
                    try {
                        process(current, version, event.wav)
                    } finally {
                        current.waiting = false
                    }
                }
            }
        }
    }

    private suspend fun process(current: Session, version: Long, audio: ByteArray) {
        val utterance = UUID.randomUUID().toString()
        val scope = current.game.json().put("sessionId", current.id).put("utteranceId", utterance)
        val metadata = JSONObject(scope.toString()).put("preview", current.preview).put("historyVersion", version)
        lastHeard = null
        status = "Sending speech to Whisper…"
        var saving = false
        try {
            val reply = phone.transcribe(current.phoneId, metadata, audio)
            if (!isCurrent(current)) return
            if (current.preview) lastHeard = reply.optString("transcript").takeIf { it.isNotBlank() }
            status = when (reply.optString("status")) {
                "preview" -> reply.optString("label")
                "unclear", "ineligible", "rejected" -> {
                    retryFeedback(current)
                    when (reply.optString("status")) {
                        "unclear" -> "Say who scored or say “cancel”."
                        "ineligible" -> "That score change is unavailable."
                        else -> reply.optString("message").ifBlank { "Command rejected. Try again." }
                    }
                }
                "ready" -> {
                    if (current.preview) return
                    saving = true
                    status = "Saving score change…"
                    val saved = phone.save(current.phoneId, scope)
                    scoreboard.refreshVoiceScore()
                    if (!isCurrent(current)) return
                    when {
                        saved.optString("status") == "saved" && saved.optString("actionId") == utterance -> {
                            onSaved()
                            "${reply.optString("label")} · Saved"
                        }
                        saved.optString("status") == "rejected" -> {
                            retryFeedback(current)
                            saved.optString("message").ifBlank { "Command rejected. Try again." }
                        }
                        else -> {
                            failed(current, saving = true)
                            return
                        }
                    }
                }
                else -> {
                    stop(reply.optString("message").ifBlank { "Could not reach Whisper through the phone." })
                    retryFeedback(current)
                    return
                }
            }
        } catch (_: TimeoutCancellationException) {
            failed(current, saving)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            failed(current, saving)
        }
    }

    private fun failed(current: Session, saving: Boolean) {
        if (saving) scoreboard.refreshVoiceScore()
        if (session !== current) return
        if (saving) {
            stop("Save unconfirmed. Check the score before repeating.")
            showFeedback(VoiceActivity.Unconfirmed)
        } else {
            stop("Could not send speech through the paired phone.")
            retryFeedback(current)
        }
    }

    private fun retryFeedback(current: Session) {
        if (current.preview || scoreboard.selected != current.game || isWatchLocked()) return
        showFeedback(VoiceActivity.Failed)
        onTryAgain()
    }

    private fun showFeedback(activity: VoiceActivity) {
        clearFeedback()
        feedbackActivity = activity
        feedbackTimer = scope.launch {
            delay(1_400)
            feedbackActivity = null
        }
    }

    private fun clearFeedback() {
        feedbackTimer?.cancel()
        feedbackActivity = null
    }

    fun stop(message: String = "Voice off") {
        clearFeedback()
        val current = session ?: return
        session = null
        current.request?.cancel()
        listening?.cancel()
        listening = null
        lastHeard = null
        status = message
    }

    private fun isCurrent(current: Session) = session === current && scoreboard.voiceGame == current.game &&
        scoreboard.voicePhoneId == current.phoneId && !isWatchLocked()

    private fun unavailable(game: WatchGame) = when {
        scoreboard.selected != game -> "Voice stopped when the game or account changed."
        isWatchLocked() -> "Voice stopped while the watch is locked."
        scoreboard.connection != null && scoreboard.voiceGame == null -> scoreboard.connection.orEmpty()
        scoreboard.voiceGame == null -> "Voice is unavailable for this game."
        else -> "Wait for the score to refresh before starting voice."
    }
}
