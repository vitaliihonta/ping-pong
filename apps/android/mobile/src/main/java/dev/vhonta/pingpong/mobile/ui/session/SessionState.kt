package dev.vhonta.pingpong.mobile.ui.session

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.vhonta.pingpong.mobile.data.network.ApiFailure
import dev.vhonta.pingpong.mobile.data.players.Account
import dev.vhonta.pingpong.mobile.data.players.Player
import dev.vhonta.pingpong.mobile.data.players.PlayerRepository
import dev.vhonta.pingpong.mobile.data.session.Credential
import dev.vhonta.pingpong.mobile.data.session.ManagedOAuth
import dev.vhonta.pingpong.mobile.data.session.SessionRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext

internal class SessionState(
    private val repository: SessionRepository,
    private val players: PlayerRepository,
) {
    var credential: Credential? = null
        private set
    private var generation = 0

    var pending: ManagedOAuth.Pending? = null
    var browserUrl by mutableStateOf<Uri?>(null)
        private set
    var account by mutableStateOf<Account?>(null)
        private set

    val canRetryProfile: Boolean get() = credential != null && account == null

    suspend fun loadProfile() {
        credential = credential ?: repository.loadCredential()
        if (credential != null) account = authenticated(players::me)
    }

    suspend fun startSignIn() {
        val (url, attempt) = repository.startSignIn()
        pending = attempt
        browserUrl = url
    }

    fun browserOpened(opened: Boolean) {
        browserUrl = null
        if (!opened) pending = null
    }

    sealed interface Callback {
        data object Incomplete : Callback
        data class Exchange(val code: String, val attempt: ManagedOAuth.Pending) : Callback
    }

    fun receiveCallback(uri: Uri): Callback? {
        val attempt = pending ?: return null
        if (uri.getQueryParameter("state") != attempt.state) return null
        pending = null
        val code = uri.getQueryParameter("code")
        return if (code.isNullOrBlank() || uri.getQueryParameter("error") != null) {
            Callback.Incomplete
        } else {
            Callback.Exchange(code, attempt)
        }
    }

    suspend fun finishSignIn(callback: Callback.Exchange) {
        credential = repository.finishSignIn(callback.code, callback.attempt)
        generation++
        account = authenticated(players::me)
    }

    suspend fun register(name: String): Boolean {
        val email = account?.email ?: return false
        account = authenticated { players.register(it, email, name.trim()) }
        return true
    }

    fun updateProfile(player: Player) {
        account = account?.copy(player = player)
    }

    fun requireRegistration() {
        generation++
        account = account?.copy(player = null)
    }

    fun expire() {
        generation++
        credential = null
        account = null
    }

    suspend fun clearStoredCredential() = withContext(NonCancellable) {
        repository.clearCredential()
    }

    suspend fun <T> authenticated(operation: suspend (String) -> T): T {
        val saved = credential
        if (saved == null || saved.isExpired()) {
            throw ApiFailure(401, null, "Sign in again to continue.")
        }
        val started = generation
        try {
            return operation(saved.token)
        } finally {
            if (generation != started || credential != saved) {
                throw CancellationException("The account session changed")
            }
        }
    }
}
