package dev.vhonta.pingpong.wear

import android.app.KeyguardManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.DisposableEffect
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.material3.MaterialTheme
import dev.vhonta.pingpong.wear.data.InvitationPhoneClient
import dev.vhonta.pingpong.wear.data.PendingWatchCommandStore
import dev.vhonta.pingpong.wear.data.ScoreboardPhoneClient
import dev.vhonta.pingpong.wear.data.WatchAudioCapture
import dev.vhonta.pingpong.wear.data.WatchVoicePhoneClient
import dev.vhonta.pingpong.wear.ui.WatchScoreboard
import dev.vhonta.pingpong.wear.ui.WatchScoreboardState
import dev.vhonta.pingpong.wear.ui.WatchVoiceState

class MainActivity : ComponentActivity() {
    private val scoreboard by lazy {
        WatchScoreboardState(
            lifecycleScope, ScoreboardPhoneClient(applicationContext), InvitationPhoneClient(applicationContext),
            PendingWatchCommandStore(applicationContext),
        )
    }
    private val voice by lazy {
        val keyguard = getSystemService(KeyguardManager::class.java)
        WatchVoiceState(lifecycleScope, scoreboard, WatchAudioCapture(), WatchVoicePhoneClient(applicationContext),
            isWatchLocked = { keyguard?.isDeviceLocked == true }, onSaved = ::confirmVoiceScore)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val keepScreenOn = voice.keepScreenOn
            DisposableEffect(keepScreenOn) {
                if (keepScreenOn) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                onDispose { window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
            }
            MaterialTheme { WatchScoreboard(scoreboard, voice) }
        }
    }

    override fun onStart() {
        super.onStart()
        scoreboard.start()
    }

    override fun onStop() {
        voice.stop("Voice stopped when you left the watch app.")
        scoreboard.stop()
        super.onStop()
    }

    @Suppress("DEPRECATION")
    private fun confirmVoiceScore() {
        val vibrator = if (Build.VERSION.SDK_INT >= 31) {
            getSystemService(VibratorManager::class.java)?.defaultVibrator
        } else {
            getSystemService(Vibrator::class.java)
        }
        runCatching { vibrator?.vibrate(VibrationEffect.createOneShot(85L, VibrationEffect.DEFAULT_AMPLITUDE)) }
    }
}
