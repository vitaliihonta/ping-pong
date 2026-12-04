package dev.vhonta.pingpong.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val phone by lazy { InvitationPhoneClient(applicationContext) }
    private var pending by mutableStateOf<String?>(null)
    private var status by mutableStateOf("Checking for game invitations…")
    private var busy by mutableStateOf(false)
    private var poll: Job? = null
    private var handoff: Job? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(
                        Modifier.padding(22.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(status, textAlign = TextAlign.Center)
                        if (pending != null) {
                            Button(onClick = ::openOnPhone, enabled = !busy) {
                                Text("Open on phone")
                            }
                        }
                    }
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        poll = lifecycleScope.launch {
            while (true) {
                if (!busy) readPending()
                delay(5_000)
            }
        }
    }

    override fun onStop() {
        poll?.cancel()
        handoff?.cancel()
        pending = null
        status = "Checking for game invitations…"
        super.onStop()
    }

    private suspend fun readPending() {
        try {
            val next = phone.pending()
            if (!busy) {
                pending = next
                if (next != null) status = "Game invitation"
                else if (status.startsWith("Checking") || status == "Game invitation") {
                    status = "No game invitations"
                }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            if (!busy) {
                pending = null
                status = "Could not reach the phone"
            }
        }
    }

    private fun openOnPhone() {
        val id = pending ?: return
        if (busy) return
        busy = true
        handoff = lifecycleScope.launch {
            try {
                status = when (phone.open(id)) {
                    "opened" -> "Game opened on phone"
                    "queued" -> "Open the invitation in Ping Pong on your phone"
                    else -> "Could not open the game on phone"
                }
                pending = null
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                pending = null
                status = "Could not open the game on phone"
            } finally {
                busy = false
            }
        }
    }
}
