package dev.vhonta.pingpong.wear

import android.app.KeyguardManager
import android.Manifest
import android.content.pm.PackageManager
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
import dev.vhonta.pingpong.wear.data.InvitationPhoneClient
import dev.vhonta.pingpong.wear.data.PendingWatchCommandStore
import dev.vhonta.pingpong.wear.data.ScoreboardPhoneClient
import dev.vhonta.pingpong.wear.data.WatchAudioCapture
import dev.vhonta.pingpong.wear.data.WatchSpeechCue
import dev.vhonta.pingpong.wear.data.WatchVoicePhoneClient
import dev.vhonta.pingpong.wear.data.WatchVoicePreferences
import dev.vhonta.pingpong.wear.ui.WatchScoreboard
import dev.vhonta.pingpong.wear.ui.WatchScoreboardState
import dev.vhonta.pingpong.wear.ui.WatchVoiceState
import dev.vhonta.pingpong.wear.ui.theme.UchihaTheme

class MainActivity : ComponentActivity() {
    private val speech by lazy { WatchSpeechCue(applicationContext, ::vibrateSwitchHands) }
    private val voicePreferences by lazy { WatchVoicePreferences(applicationContext) }
    private val scoreboard by lazy {
        WatchScoreboardState(
            lifecycleScope, ScoreboardPhoneClient(applicationContext), InvitationPhoneClient(applicationContext),
            PendingWatchCommandStore(applicationContext),
            announceSwitchHands = speech::switchHands, stopSwitchHands = speech::stop,
            pendingVoiceActionId = voicePreferences::pendingSave,
        )
    }
    private val voice by lazy {
        val keyguard = getSystemService(KeyguardManager::class.java)
        WatchVoiceState(lifecycleScope, scoreboard, WatchAudioCapture(), WatchVoicePhoneClient(applicationContext),
            preferences = voicePreferences,
            isWatchLocked = { keyguard?.isDeviceLocked == true },
            hasMicrophonePermission = { checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED },
            suppressCapture = { speech.suppressCapture }, onSaved = ::confirmVoiceScore,
            onTryAgain = speech::tryAgain)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val keepScreenOn = voice.active
            DisposableEffect(keepScreenOn) {
                if (keepScreenOn) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                onDispose { window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
            }
            UchihaTheme { WatchScoreboard(scoreboard, voice) }
        }
    }

    override fun onStart() {
        super.onStart()
        scoreboard.start()
        voice.enterForeground()
    }

    override fun onStop() {
        voice.leaveForeground()
        scoreboard.stop()
        super.onStop()
    }

    override fun onDestroy() {
        speech.close()
        super.onDestroy()
    }

    private fun vibrateSwitchHands() = vibrate(VibrationEffect.createWaveform(longArrayOf(0, 55, 55, 55), -1))

    private fun confirmVoiceScore() =
        vibrate(VibrationEffect.createOneShot(85L, VibrationEffect.DEFAULT_AMPLITUDE))

    @Suppress("DEPRECATION")
    private fun vibrate(effect: VibrationEffect) {
        val vibrator = if (Build.VERSION.SDK_INT >= 31) {
            getSystemService(VibratorManager::class.java)?.defaultVibrator
        } else {
            getSystemService(Vibrator::class.java)
        }
        runCatching { vibrator?.vibrate(effect) }
    }
}
