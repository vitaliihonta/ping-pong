package dev.vhonta.pingpong.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.material3.MaterialTheme
import dev.vhonta.pingpong.wear.data.InvitationPhoneClient
import dev.vhonta.pingpong.wear.data.PendingWatchCommandStore
import dev.vhonta.pingpong.wear.data.ScoreboardPhoneClient
import dev.vhonta.pingpong.wear.ui.WatchScoreboard
import dev.vhonta.pingpong.wear.ui.WatchScoreboardState

class MainActivity : ComponentActivity() {
    private val scoreboard by lazy {
        WatchScoreboardState(
            lifecycleScope, ScoreboardPhoneClient(applicationContext), InvitationPhoneClient(applicationContext),
            PendingWatchCommandStore(applicationContext),
        )
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { WatchScoreboard(scoreboard) } }
    }

    override fun onStart() {
        super.onStart()
        scoreboard.start()
    }

    override fun onStop() {
        scoreboard.stop()
        super.onStop()
    }
}
