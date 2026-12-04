package dev.vhonta.pingpong.mobile.ui.players

import android.content.ContentResolver
import android.graphics.Bitmap
import android.net.Uri
import android.util.LruCache
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.vhonta.pingpong.mobile.data.network.ApiFailure
import dev.vhonta.pingpong.mobile.data.network.readLimited
import dev.vhonta.pingpong.mobile.data.players.FriendshipStatus
import dev.vhonta.pingpong.mobile.data.players.Player
import dev.vhonta.pingpong.mobile.data.players.PlayerRepository
import dev.vhonta.pingpong.mobile.ui.session.SessionState
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal class PlayerDirectoryState(
    private val repository: PlayerRepository,
    private val session: SessionState,
    private val contentResolver: ContentResolver,
) {
    private val avatarCache = LruCache<String, Bitmap>(24)

    var players by mutableStateOf<List<Player>?>(null)
        private set
    var friendships by mutableStateOf<Map<String, FriendshipStatus>?>(null)
        private set

    suspend fun load() {
        players = session.authenticated(repository::players)
        friendships = session.authenticated(repository::friendships).associate { it.playerId to it.status }
    }

    suspend fun updateFriendship(playerId: String, accept: Boolean) {
        val relationship = session.authenticated { repository.updateFriendship(it, playerId, accept) }
        friendships = friendships.orEmpty() + (relationship.playerId to relationship.status)
    }

    suspend fun saveAvatar(uri: Uri?) {
        val photo = if (uri == null) null else withContext(Dispatchers.IO) {
            contentResolver.openInputStream(uri)
                ?.use { it.readLimited(5 * 1024 * 1024) }
                ?: throw ApiFailure(400, "INVALID_AVATAR", "Could not open this photo.")
        }
        val saved = session.authenticated { repository.saveAvatar(it, photo) }
        session.updateProfile(saved)
        players = players?.map { if (it.id == saved.id) saved else it }
    }

    suspend fun avatar(path: String): Bitmap? {
        avatarCache.get(path)?.let { return it }
        return try {
            session.authenticated { repository.avatar(it, path) }?.also { avatarCache.put(path, it) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
    }

    fun clear() {
        avatarCache.evictAll()
        players = null
        friendships = null
    }
}
