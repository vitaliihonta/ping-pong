package dev.vhonta.pingpong.mobile

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

class MainActivity : ComponentActivity() {
    private val redirectUri by lazy { "$packageName:/oauth/callback" }
    private val oauth by lazy { ManagedOAuth(redirectUri) }
    private var pending: ManagedOAuth.Pending? = null
    private var busy by mutableStateOf(false)
    private var status by mutableStateOf("Sign in to check the Ping Pong API.")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pending = savedInstanceState?.getStringArray("oauthPending")?.let {
            ManagedOAuth.Pending(it[0], it[1], it[2], it[3])
        }
        handleCallback(intent)
        setContent {
            MaterialTheme {
                Scaffold { contentPadding ->
                    Column(
                        modifier = Modifier.fillMaxSize().padding(contentPadding).padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
                    ) {
                        Text("Ping Pong", style = MaterialTheme.typography.headlineMedium)
                        Text(status)
                        Button(onClick = ::startSignIn, enabled = !busy) {
                            Text("Sign in")
                        }
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleCallback(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        pending?.let {
            outState.putStringArray("oauthPending", arrayOf(it.state, it.verifier, it.clientId, it.tokenEndpoint))
        }
        super.onSaveInstanceState(outState)
    }

    private fun startSignIn() {
        busy = true
        status = "Connecting to Cloudflare Access…"
        Thread {
            val result = runCatching { oauth.start() }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                busy = false
                result.onSuccess { (url, attempt) ->
                    pending = attempt
                    status = "Finish signing in in your browser."
                    if (runCatching { startActivity(Intent(Intent.ACTION_VIEW, url)) }.isFailure) {
                        pending = null
                        status = "Could not open the sign-in page."
                    }
                }.onFailure {
                    status = "Could not start sign-in. Try again."
                }
            }
        }.start()
    }

    private fun handleCallback(intent: Intent) {
        val uri = intent.data ?: return
        if (uri.toString().substringBefore('?') != redirectUri) return
        intent.data = null
        val attempt = pending ?: return
        if (uri.getQueryParameter("state") != attempt.state) return
        pending = null
        val code = uri.getQueryParameter("code")
        if (code.isNullOrBlank() || uri.getQueryParameter("error") != null) {
            status = "Sign-in did not complete. Try again."
            return
        }
        busy = true
        status = "Checking API access…"
        Thread {
            val result = runCatching { oauth.verifyApi(code, attempt) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                busy = false
                status = if (result.isSuccess) "API connected" else "API check failed. Try signing in again."
            }
        }.start()
    }
}
