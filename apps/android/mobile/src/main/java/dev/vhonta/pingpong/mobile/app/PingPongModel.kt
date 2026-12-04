package dev.vhonta.pingpong.mobile.app

import android.app.Application
import android.graphics.Bitmap
import android.net.Uri
import android.util.LruCache
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionEvent
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionGame
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionGameSetup
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionGameStatus
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionRepository
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionSummary
import dev.vhonta.pingpong.mobile.data.competitions.PointAction
import dev.vhonta.pingpong.mobile.data.network.ApiFailure
import dev.vhonta.pingpong.mobile.data.network.readLimited
import dev.vhonta.pingpong.mobile.data.players.Account
import dev.vhonta.pingpong.mobile.data.players.FriendshipStatus
import dev.vhonta.pingpong.mobile.data.players.Player
import dev.vhonta.pingpong.mobile.data.players.PlayerRepository
import dev.vhonta.pingpong.mobile.data.session.Credential
import dev.vhonta.pingpong.mobile.data.session.ManagedOAuth
import dev.vhonta.pingpong.mobile.data.session.SessionRepository
import dev.vhonta.pingpong.mobile.ui.competitions.CompetitionState
import dev.vhonta.pingpong.mobile.ui.competitions.Competitions
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID
import kotlin.random.Random

internal class PingPongModel(application: Application) : AndroidViewModel(application) {
    private val sessionRepository = SessionRepository(application, "${application.packageName}:/oauth/callback")
    private val playerRepository = PlayerRepository()
    private val competitionRepository = CompetitionRepository()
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
    private val savedCompetition = CompetitionState()
    val competition get() = savedCompetition.detail
    private var competitionGameId
        get() = savedCompetition.selectedGameId
        set(value) { savedCompetition.selectedGameId = value }
    private var unconfirmedPoints
        get() = savedCompetition.pendingPoints
        set(value) { savedCompetition.pendingPoints = value }
    val savingPoint get() = savedCompetition.savingPoint
    var refreshingCompetition by mutableStateOf(false)
        private set
    var competitionRefreshProblem by mutableStateOf<String?>(null)
        private set
    var liveConnected by mutableStateOf(false)
        private set
    var foreground by mutableStateOf(false)
        private set
    private var refreshJob: Job? = null
    private var refreshAgain = false
    private var refreshGeneration = 0
    private var wantedRevision = -1L
    private var activeSubscription: Any? = null
    private var watchJob: Job? = null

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
        credential = credential ?: sessionRepository.loadCredential()
        if (credential != null) {
            account = call { playerRepository.me(it) }
            if (account?.player != null) loadCompetitions()
        }
    }

    fun retryProfile() = loadProfile()

    fun signIn() = runRequest(fallback = "Could not start sign-in. Try again.") {
        val (url, attempt) = sessionRepository.startSignIn()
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
            credential = sessionRepository.finishSignIn(code, attempt)
            account = call { playerRepository.me(it) }
            if (account?.player != null) loadCompetitions()
        }
    }

    fun register(name: String) = runRequest {
        val email = account?.email ?: return@runRequest
        account = call { playerRepository.register(it, email, name.trim()) }
        loadCompetitions()
    }

    fun show(page: Page) = runRequest {
        this.page = page
        if (!viewingCompetition()) stopCompetitionRefresh()
        when (page) {
            Page.Competitions -> loadCompetitions()
            Page.Players -> {
                players = call { playerRepository.players(it) }
                loadFriendships()
            }
            Page.CompetitionDetail, Page.Scoreboard -> Unit
        }
    }

    fun updateFriendship(playerId: String, accept: Boolean) = runRequest {
        val relationship = call { playerRepository.updateFriendship(it, playerId, accept) }
        friendships = friendships.orEmpty() + (relationship.playerId to relationship.status)
    }

    fun openCompetition(id: String) = runRequest {
        savedCompetition.open(call { competitionRepository.competition(it, id) })
        page = Page.CompetitionDetail
        startCompetitionWatch()
    }

    fun createCompetition(name: String, playerIds: List<String>) = runRequest {
        savedCompetition.open(call { competitionRepository.createCompetition(it, name, playerIds) })
        page = Page.CompetitionDetail
        startCompetitionWatch()
    }

    private fun viewingCompetition() = page == Page.CompetitionDetail || page == Page.Scoreboard

    fun updateForeground(active: Boolean) {
        foreground = active
        if (active) {
            startCompetitionWatch()
        } else {
            stopCompetitionWatch()
            cancelCompetitionRefresh()
        }
    }

    private fun startCompetitionWatch() {
        val current = competition ?: return
        if (!foreground || !viewingCompetition() || !current.summary.isOpen || watchJob?.isActive == true) return
        val subscription = Any()
        activeSubscription = subscription
        watchJob = viewModelScope.launch { watchCompetition(current.summary.id, subscription) }
    }

    private fun stopCompetitionWatch() {
        activeSubscription = null
        liveConnected = false
        watchJob?.cancel()
        watchJob = null
    }

    private fun cancelCompetitionRefresh() {
        refreshGeneration++
        refreshJob?.cancel()
        refreshJob = null
        refreshAgain = false
        refreshingCompetition = false
    }

    private fun stopCompetitionRefresh() {
        cancelCompetitionRefresh()
        wantedRevision = -1
        competitionRefreshProblem = null
        stopCompetitionWatch()
    }

    private fun refreshAfterWrite(competitionId: String, saved: CompetitionGame) {
        cancelCompetitionRefresh()
        savedCompetition.applyGame(competitionId, saved)
        requestCompetitionRefresh()
    }

    fun refreshCompetition() = requestCompetitionRefresh(reportError = true)

    private fun requestCompetitionRefresh(revision: Long? = null, reportError: Boolean = false) {
        val id = competition?.summary?.id ?: return
        val session = credential ?: return
        if (!foreground || !viewingCompetition()) return
        if (revision != null) {
            if (revision <= maxOf(competition?.revision ?: -1, wantedRevision)) return
            wantedRevision = revision
        }
        if (refreshJob?.isActive == true) {
            refreshAgain = true
            return
        }
        val generation = refreshGeneration
        refreshJob = viewModelScope.launch {
            refreshingCompetition = true
            try {
                var remainingRetries = 3
                do {
                    refreshAgain = false
                    val snapshot = call { competitionRepository.competition(it, id) }
                    if (refreshGeneration != generation || credential != session ||
                        !foreground || !viewingCompetition()) return@launch
                    if (snapshot.revision >= wantedRevision) {
                        savedCompetition.applySnapshot(snapshot)
                        competitionRefreshProblem = null
                        if (!snapshot.summary.isOpen) {
                            stopCompetitionWatch()
                            break
                        }
                    } else if (remainingRetries > 0) {
                        delay(200L shl (3 - remainingRetries--))
                        refreshAgain = true
                    }
                } while (refreshAgain && competition?.summary?.id == id)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                if (refreshGeneration == generation && credential == session &&
                    competition?.summary?.id == id && viewingCompetition()) {
                    if (error is ApiFailure && (error.requiresSignIn || error.code == "REGISTRATION_REQUIRED")) {
                        handleRequestError(error, "Could not refresh the competition.")
                    } else if (reportError) {
                        competitionRefreshProblem = error.message ?: "Could not refresh the competition."
                    }
                }
            } finally {
                if (refreshGeneration == generation) refreshingCompetition = false
            }
        }
    }

    private suspend fun watchCompetition(id: String, subscription: Any) = coroutineScope {
        val session = credential ?: return@coroutineScope
        requestCompetitionRefresh()
        val polling = launch {
            while (activeSubscription === subscription) {
                delay(Random.nextLong(27_000, 33_001))
                if (activeSubscription === subscription) requestCompetitionRefresh()
            }
        }
        var retryMs = 1_000L
        try {
            while (activeSubscription === subscription && foreground && viewingCompetition() &&
                competition?.summary?.id == id && competition?.summary?.isOpen == true &&
                credential == session) {
                if (session.isExpired()) {
                    handleRequestError(ApiFailure(401, null, "Sign in again to continue."), "")
                    break
                }
                try {
                    competitionRepository.events(session.token, id).collect { event ->
                        if (activeSubscription !== subscription) return@collect
                        when (event) {
                            CompetitionEvent.Ready -> {
                                liveConnected = true
                                retryMs = 1_000
                                requestCompetitionRefresh()
                            }
                            is CompetitionEvent.Changed -> requestCompetitionRefresh(event.revision)
                        }
                    }
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (error: ApiFailure) {
                    if (error.requiresSignIn || error.code == "REGISTRATION_REQUIRED") {
                        handleRequestError(error, "Live updates are unavailable.")
                        break
                    }
                } catch (_: Exception) {
                    // The snapshot read and reconnect below recover from a dropped stream.
                }
                if (activeSubscription !== subscription) break
                liveConnected = false
                requestCompetitionRefresh()
                delay(Random.nextLong(retryMs * 8 / 10, retryMs * 12 / 10 + 1))
                retryMs = (retryMs * 2).coerceAtMost(30_000)
            }
        } finally {
            polling.cancel()
            if (activeSubscription === subscription) {
                activeSubscription = null
                liveConnected = false
            }
        }
    }

    fun backToCompetition() {
        if (busy) return
        competitionGameId = null
        message = null
        page = Page.CompetitionDetail
        requestCompetitionRefresh()
    }

    fun addCompetitionGame(setup: CompetitionGameSetup) = runRequest {
        val current = competition ?: return@runRequest
        val added = try {
            call { competitionRepository.addCompetitionGame(it, current.summary.id, setup) }
        } catch (error: ApiFailure) {
            if (error.status == 409) {
                requestCompetitionRefresh()
            }
            throw error
        }
        refreshAfterWrite(current.summary.id, added)
        competitionGameId = added.id
        page = Page.Scoreboard
    }

    fun openCompetitionGame(id: String) = runRequest {
        if (competition == null) return@runRequest
        competitionGameId = id
        page = Page.Scoreboard
        requestCompetitionRefresh()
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
        savedCompetition.savingPoint = true
        unconfirmedPoints = unconfirmedPoints + (gameId to action)
        try {
            val saved = call { competitionRepository.awardPoint(it, current.summary.id, gameId, action) }
            refreshAfterWrite(current.summary.id, saved)
            unconfirmedPoints = unconfirmedPoints - gameId
        } catch (error: ApiFailure) {
            if (error.status in 400..499) {
                unconfirmedPoints = unconfirmedPoints - gameId
                if (error.status == 409) requestCompetitionRefresh()
            }
            throw error
        } finally {
            savedCompetition.savingPoint = false
        }
    }

    fun rematchCompetitionGame() = runRequest {
        val current = competition ?: return@runRequest
        val source = competitionGame ?: return@runRequest
        if (!current.summary.isOpen || source.status != CompetitionGameStatus.Finished) return@runRequest
        val created = try {
            call { competitionRepository.rematch(it, current.summary.id, source.id) }
        } catch (error: ApiFailure) {
            if (error.status == 409) requestCompetitionRefresh()
            throw error
        }
        refreshAfterWrite(current.summary.id, created)
        competitionGameId = created.id
    }

    fun abandonCompetitionGame() = runRequest {
        val current = competition ?: return@runRequest
        val game = competitionGame ?: return@runRequest
        if (!current.summary.isOpen || game.status != CompetitionGameStatus.InProgress) return@runRequest
        try {
            val saved = call { competitionRepository.abandonGame(it, current.summary.id, game.id) }
            refreshAfterWrite(current.summary.id, saved)
            unconfirmedPoints = unconfirmedPoints - game.id
        } catch (error: ApiFailure) {
            if (error.status == 409) {
                requestCompetitionRefresh()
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
        val saved = call { playerRepository.saveAvatar(it, photo) }
        account = account?.copy(player = saved)
        players = players?.map { if (it.id == saved.id) saved else it }
    }

    suspend fun avatar(path: String): Bitmap? {
        avatarCache.get(path)?.let { return it }
        return try {
            call { playerRepository.avatar(it, path) }?.also { avatarCache.put(path, it) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
    }

    fun endCompetition() = runRequest {
        val id = competition?.summary?.id ?: return@runRequest
        savedCompetition.applyEnd(call { competitionRepository.endCompetition(it, id) })
        stopCompetitionRefresh()
    }

    private suspend fun loadCompetitions() {
        competitions = call { competitionRepository.competitions(it) }
        players = call { playerRepository.players(it) }
        loadFriendships()
    }

    private suspend fun loadFriendships() {
        friendships = call { playerRepository.friendships(it) }.associate { it.playerId to it.status }
    }

    private suspend fun <T> call(operation: suspend (String) -> T): T {
        val saved = credential
        if (saved == null || saved.isExpired()) {
            throw ApiFailure(401, null, "Sign in again to continue.")
        }
        val result = operation(saved.token)
        if (credential != saved) throw CancellationException("The account session changed")
        return result
    }

    private suspend fun handleRequestError(error: Exception, fallback: String) {
        if (error is ApiFailure && error.requiresSignIn) {
            credential = null
            avatarCache.evictAll()
            account = null
            players = null
            friendships = null
            competitions = null
            savedCompetition.clear()
            stopCompetitionRefresh()
            page = Page.Competitions
            message = "Sign in again to continue."
            withContext(NonCancellable) { sessionRepository.clearCredential() }
        } else if (error is ApiFailure && error.code == "REGISTRATION_REQUIRED") {
            account = account?.copy(player = null)
            players = null
            friendships = null
            competitions = null
            savedCompetition.clear()
            stopCompetitionRefresh()
            page = Page.Competitions
            message = error.message
        } else {
            message = if (error is ApiFailure) error.message else fallback
        }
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
                handleRequestError(error, fallback)
            } finally {
                busy = false
            }
        }
    }
}
