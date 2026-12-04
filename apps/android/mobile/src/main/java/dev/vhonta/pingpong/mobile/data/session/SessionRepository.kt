package dev.vhonta.pingpong.mobile.data.session

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal class SessionRepository(context: Context, redirectUri: String) {
    private val oauth = ManagedOAuth(redirectUri)
    private val store = CredentialStore(context)

    suspend fun loadCredential() = withContext(Dispatchers.IO) { store.load() }

    suspend fun startSignIn() = withContext(Dispatchers.IO) { oauth.start() }

    suspend fun finishSignIn(code: String, pending: ManagedOAuth.Pending) = withContext(Dispatchers.IO) {
        oauth.exchange(code, pending).also(store::save)
    }

    suspend fun clearCredential() = withContext(Dispatchers.IO) { store.clear() }
}
