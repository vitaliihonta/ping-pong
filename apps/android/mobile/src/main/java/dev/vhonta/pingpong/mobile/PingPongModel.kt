package dev.vhonta.pingpong.mobile

import android.app.Application
import android.net.Uri
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

internal class PingPongModel(application: Application) : AndroidViewModel(application) {
    private val oauth = ManagedOAuth("${application.packageName}:/oauth/callback")
    private val store = CredentialStore(application)
    private val avatarCache = LruCache<String, Bitmap>(24)
    private var credential: Credential? = null
    private var initialized = false
    var pending: ManagedOAuth.Pending? = null
    var browserUrl by mutableStateOf<Uri?>(null)
        private set
    var busy by mutableStateOf(false)
        private set
    var message by mutableStateOf<String?>(null)
        private set
    var account by mutableStateOf<Account?>(null)
        private set
    var players by mutableStateOf<List<Player>?>(null)
        private set
    var friendships by mutableStateOf<Map<String, FriendshipStatus>?>(null)
        private set
    var page by mutableStateOf(Page.Competitions)
        private set

    var competitions by mutableStateOf<List<CompetitionSummary>?>(null)
        private set
    var competition by mutableStateOf<Competition?>(null)
        private set
    private var competitionGameId by mutableStateOf<String?>(null)
    private var unconfirmedPoints by mutableStateOf<Map<String, PointAction>>(emptyMap())
    var savingPoint by mutableStateOf(false)
        private set

    enum class Page { Competitions, Players, CompetitionDetail, Scoreboard }

    val competitionGame: CompetitionGame?
        get() = competition?.games?.find { it.id == competitionGameId }
    val canRetryPoint: Boolean
        get() = competitionGameId in unconfirmedPoints


    val canRetryProfile: Boolean get() = credential != null && account == null

    fun initialize() {
        if (initialized) return
        initialized = true
        if (pending == null) loadProfile()
    }

    private fun loadProfile() = runRequest {
        credential = credential ?: withContext(Dispatchers.IO) { store.load() }
        if (credential != null) {
            account = call { me() }
            if (account?.player != null) loadCompetitions()
        }
    }

    fun retryProfile() = loadProfile()

    fun signIn() = runRequest(fallback = "Could not start sign-in. Try again.") {
        val (url, attempt) = withContext(Dispatchers.IO) { oauth.start() }
        pending = attempt
        browserUrl = url
    }

    fun browserOpened(opened: Boolean) {
        browserUrl = null
        message = if (opened) "Finish signing in in your browser." else "Could not open the sign-in page."
        if (!opened) pending = null
    }

    fun finishSignIn(uri: Uri) {
        val attempt = pending ?: return
        if (uri.getQueryParameter("state") != attempt.state) return
        pending = null
        val code = uri.getQueryParameter("code")
        if (code.isNullOrBlank() || uri.getQueryParameter("error") != null) {
            message = "Sign-in did not complete. Try again."
            return
        }
        runRequest(fallback = "Could not complete sign-in. Try again.") {
            credential = withContext(Dispatchers.IO) {
                oauth.exchange(code, attempt).also(store::save)
            }
            account = call { me() }
            if (account?.player != null) loadCompetitions()
        }
    }

    fun register(name: String) = runRequest {
        val email = account?.email ?: return@runRequest
        account = call { register(email, name.trim()) }
        loadCompetitions()
    }

    fun show(page: Page) = runRequest {
        this.page = page
        when (page) {
            Page.Competitions -> loadCompetitions()
            Page.Players -> {
                players = call { players() }
                loadFriendships()
            }
            Page.CompetitionDetail, Page.Scoreboard -> Unit
        }
    }

    fun updateFriendship(playerId: String, accept: Boolean) = runRequest {
        val relationship = call { updateFriendship(playerId, accept) }
        friendships = friendships.orEmpty() + (relationship.playerId to relationship.status)
    }

    fun openCompetition(id: String) = runRequest {
        competition = call { competition(id) }
        competitionGameId = null
        page = Page.CompetitionDetail
    }

    fun createCompetition(name: String, playerIds: List<String>) = runRequest {
        competition = call { createCompetition(name, playerIds) }
        competitionGameId = null
        page = Page.CompetitionDetail
    }

    fun refreshCompetition() = runRequest {
        val id = competition?.summary?.id ?: return@runRequest
        competition = call { competition(id) }
    }

    fun backToCompetition() {
        if (busy) return
        competitionGameId = null
        message = null
        page = Page.CompetitionDetail
        refreshCompetition()
    }

    fun addCompetitionGame(setup: CompetitionGameSetup) = runRequest {
        val current = competition ?: return@runRequest
        val added = try {
            call { addCompetitionGame(current.summary.id, setup) }
        } catch (error: ApiFailure) {
            if (error.status == 409) {
                competition = call { competition(current.summary.id) }
            }
            throw error
        }
        competition = current.copy(games = current.games + added)
        competitionGameId = added.id
        page = Page.Scoreboard
    }

    fun openCompetitionGame(id: String) = runRequest {
        val current = competition ?: return@runRequest
        competitionGameId = id
        page = Page.Scoreboard
        competition = call { competition(current.summary.id) }
    }

    fun awardCompetitionPoint(playerId: String) {
        val gameId = competitionGameId ?: return
        if (gameId in unconfirmedPoints) return
        sendCompetitionPoint(gameId, PointAction(playerId, UUID.randomUUID().toString()))
    }

    fun retryCompetitionPoint() {
        val gameId = competitionGameId ?: return
        val action = unconfirmedPoints[gameId] ?: return
        sendCompetitionPoint(gameId, action)
    }

    private fun sendCompetitionPoint(gameId: String, action: PointAction) = runRequest(
        fallback = "Could not confirm the point. Retry the same point.",
    ) {
        val current = competition ?: return@runRequest
        savingPoint = true
        unconfirmedPoints = unconfirmedPoints + (gameId to action)
        try {
            val saved = call { awardPoint(current.summary.id, gameId, action) }
            competition = current.copy(games = current.games.map { if (it.id == saved.id) saved else it })
            unconfirmedPoints = unconfirmedPoints - gameId
        } catch (error: ApiFailure) {
            if (error.status in 400..499) {
                unconfirmedPoints = unconfirmedPoints - gameId
                if (error.status == 409) competition = call { competition(current.summary.id) }
            }
            throw error
        } finally {
            savingPoint = false
        }
    }

    fun rematchCompetitionGame() = runRequest {
        val current = competition ?: return@runRequest
        val source = competitionGame ?: return@runRequest
        if (!current.summary.isOpen || source.status != CompetitionGameStatus.Finished) return@runRequest
        val created = try {
            call { rematch(current.summary.id, source.id) }
        } catch (error: ApiFailure) {
            if (error.status == 409) competition = call { competition(current.summary.id) }
            throw error
        }
        competition = current.copy(games = current.games + created)
        competitionGameId = created.id
    }

    fun abandonCompetitionGame() = runRequest {
        val current = competition ?: return@runRequest
        val game = competitionGame ?: return@runRequest
        if (!current.summary.isOpen || game.status != CompetitionGameStatus.InProgress) return@runRequest
        try {
            val saved = call { abandonGame(current.summary.id, game.id) }
            competition = current.copy(games = current.games.map { if (it.id == saved.id) saved else it })
            unconfirmedPoints = unconfirmedPoints - game.id
        } catch (error: ApiFailure) {
            if (error.status == 409) {
                competition = call { competition(current.summary.id) }
                unconfirmedPoints = unconfirmedPoints - game.id
            }
            throw error
        }
    }

    fun saveAvatar(uri: Uri?) = runRequest(fallback = "Could not update your photo. Try again.") {
        val photo = if (uri == null) null else withContext(Dispatchers.IO) {
            getApplication<Application>().contentResolver.openInputStream(uri)
                ?.use { it.readLimited(5 * 1024 * 1024) }
                ?: throw ApiFailure(400, "INVALID_AVATAR", "Could not open this photo.")
        }
        val saved = call { saveAvatar(photo) }
        account = account?.copy(player = saved)
        players = players?.map { if (it.id == saved.id) saved else it }
    }

    suspend fun avatar(path: String): Bitmap? {
        avatarCache.get(path)?.let { return it }
        return try {
            call {
                val image = avatar(path)
                BitmapFactory.decodeByteArray(image, 0, image.size)
            }?.also { avatarCache.put(path, it) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
    }

    fun endCompetition() = runRequest {
        val id = competition?.summary?.id ?: return@runRequest
        competition = call { endCompetition(id) }
    }

    private suspend fun loadCompetitions() {
        competitions = call { competitions() }
        players = call { players() }
        loadFriendships()
    }

    private suspend fun loadFriendships() {
        friendships = call { friendships() }.associate { it.playerId to it.status }
    }

    private suspend fun <T> call(operation: PingPongApi.() -> T): T {
        val saved = credential
        if (saved == null || saved.isExpired()) {
            throw ApiFailure(401, null, "Sign in again to continue.")
        }
        return withContext(Dispatchers.IO) { PingPongApi(saved.token).operation() }
    }

    private fun runRequest(
        fallback: String = "Could not complete the request. Try again.",
        operation: suspend () -> Unit,
    ) {
        if (busy) return
        busy = true
        message = null
        viewModelScope.launch {
            try {
                operation()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                if (error is ApiFailure && error.requiresSignIn) {
                    credential = null
                    avatarCache.evictAll()
                    account = null
                    players = null
                    friendships = null
                    competitions = null
                    competition = null
                    competitionGameId = null
                    unconfirmedPoints = emptyMap()
                    page = Page.Competitions
                    withContext(Dispatchers.IO) { store.clear() }
                    message = "Sign in again to continue."
                } else {
                    message = if (error is ApiFailure) error.message else fallback
                }
            } finally {
                busy = false
            }
        }
    }
}
