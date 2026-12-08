package dev.vhonta.pingpong.wear

import android.app.KeyguardManager
import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch
import androidx.wear.ambient.AmbientLifecycleObserver
import dev.vhonta.pingpong.wear.data.InvitationPhoneClient
import dev.vhonta.pingpong.wear.data.PendingWatchCommandStore
import dev.vhonta.pingpong.wear.data.ScoreboardPhoneClient
import dev.vhonta.pingpong.wear.data.WatchAudioCapture
import dev.vhonta.pingpong.wear.data.WatchCueOutput
import dev.vhonta.pingpong.wear.data.WatchVoicePhoneClient
import dev.vhonta.pingpong.wear.data.WatchVoicePreferences
import dev.vhonta.pingpong.wear.ui.WatchScoreboard
import dev.vhonta.pingpong.wear.ui.WatchScoreboardState
import dev.vhonta.pingpong.wear.ui.WatchVoiceState
import dev.vhonta.pingpong.wear.ui.theme.UchihaTheme

class MainActivity : ComponentActivity() {
    private val cues by lazy { WatchCueOutput(applicationContext) }
    private val voicePreferences by lazy { WatchVoicePreferences(applicationContext) }
    private val scoreboard by lazy {
        WatchScoreboardState(
            lifecycleScope, ScoreboardPhoneClient(applicationContext), InvitationPhoneClient(applicationContext),
            PendingWatchCommandStore(applicationContext), cues,
            pendingVoiceActionId = voicePreferences::pendingSave,
            clock = SystemClock::uptimeMillis,
        )
    }
    private val voice by lazy {
        val keyguard = getSystemService(KeyguardManager::class.java)
        WatchVoiceState(lifecycleScope, scoreboard, WatchAudioCapture(), WatchVoicePhoneClient(applicationContext),
            preferences = voicePreferences,
            isWatchLocked = { keyguard?.isDeviceLocked == true },
            hasMicrophonePermission = { checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED },
            suppressCapture = { cues.speech.suppressCapture }, onSaved = cues::confirm,
            onTryAgain = cues.speech::tryAgain)
    }
    // Ambient only happens through a palm cover or the power button while the screen is kept on.
    // A touch in ambient mode only wakes the screen and never scores.
    private val ambient = AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
        override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) = scoreboard.updateAmbient(true)
        override fun onExitAmbient() = scoreboard.updateAmbient(false)
        override fun onUpdateAmbient() = Unit
    })
    // The Ongoing Activity's notification needs this on Wear OS 4 and later. Without it, the game still stays on screen.
    private val notifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {}
    private var askedForNotifications = false
    private var visible = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycle.addObserver(ambient)
        // Snapshot reads also run while the activity is stopped, so the service ends once the last point is saved.
        lifecycleScope.launch {
            snapshotFlow {
                val live = scoreboard.displayed?.takeIf { scoreboard.liveGame != null }
                live?.players?.joinToString("–") { it.score.toString() }
                    ?: "Saving points…".takeIf { scoreboard.sendingInBackground }
            }.distinctUntilChanged().collect { status ->
                if (status == null) {
                    LiveGameService.hide(this@MainActivity)
                } else {
                    requestNotifications()
                    LiveGameService.show(this@MainActivity, status)
                }
            }
        }
        setContent {
            // Keep the screen on for the whole live game, so a tap is never spent waking the screen.
            val keepScreenOn = voice.active || scoreboard.liveGame != null
            DisposableEffect(keepScreenOn) {
                if (keepScreenOn) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                onDispose { window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
            }
            UchihaTheme { WatchScoreboard(scoreboard, voice) }
        }
    }

    override fun onStart() {
        super.onStart()
        visible = true
        scoreboard.start()
        voice.enterForeground()
    }

    override fun onStop() {
        visible = false
        voice.leaveForeground()
        // The live-game service keeps the process in the foreground, so queued points keep sending.
        scoreboard.stop(keepSending = scoreboard.sendingInBackground)
        super.onStop()
    }

    override fun onDestroy() {
        if (!scoreboard.sendingInBackground) LiveGameService.hide(this)
        cues.close()
        super.onDestroy()
    }

    private fun requestNotifications() {
        if (askedForNotifications || !visible || Build.VERSION.SDK_INT < 33) return
        askedForNotifications = true
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
}
