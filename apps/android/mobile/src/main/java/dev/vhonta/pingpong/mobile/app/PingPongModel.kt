package dev.vhonta.pingpong.mobile.app

import android.app.Application
import android.net.Uri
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
import dev.vhonta.pingpong.mobile.data.players.PlayerRepository
import dev.vhonta.pingpong.mobile.data.session.SessionRepository
import dev.vhonta.pingpong.mobile.ui.competitions.CompetitionState
import dev.vhonta.pingpong.mobile.ui.players.PlayerDirectoryState
import dev.vhonta.pingpong.mobile.ui.session.SessionState
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.UUID
import kotlin.random.Random

internal class PingPongModel(application: Application) : AndroidViewModel(application) {
    val session = SessionState(
        SessionRepository(application, "${application.packageName}:/oauth/callback"),
        PlayerRepository(),
    )
    private val directory = PlayerDirectoryState(PlayerRepository(), session, application.contentResolver)
    private val competitionRepository = CompetitionRepository()
    private var initialized = false
    var busy by mutableStateOf(false)
        private set
    var message by mutableStateOf<String?>(null)
        private set
    val players get() = directory.players
    val friendships get() = directory.friendships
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


    fun initialize() {
        if (initialized) return
        initialized = true
        if (session.pending == null) loadProfile()
    }

    private fun loadProfile() = runRequest {
        session.loadProfile()
        if (session.account?.player != null) loadCompetitions()
    }

    fun retryProfile() = loadProfile()

    fun signIn() = runRequest(fallback = "Could not start sign-in. Try again.") {
        session.startSignIn()
    }

    fun browserOpened(opened: Boolean) {
        session.browserOpened(opened)
        message = if (opened) "Finish signing in in your browser." else "Could not open the sign-in page."
    }

    fun finishSignIn(uri: Uri) {
        when (val callback = session.receiveCallback(uri)) {
            null -> Unit
            SessionState.Callback.Incomplete -> message = "Sign-in did not complete. Try again."
            is SessionState.Callback.Exchange -> runRequest(fallback = "Could not complete sign-in. Try again.") {
                session.finishSignIn(callback)
                if (session.account?.player != null) loadCompetitions()
            }
        }
    }

    fun register(name: String) = runRequest {
        if (session.register(name)) loadCompetitions()
    }

    fun show(page: Page) = runRequest {
        this.page = page
        if (!viewingCompetition()) stopCompetitionRefresh()
        when (page) {
            Page.Competitions -> loadCompetitions()
            Page.Players -> directory.load()
            Page.CompetitionDetail, Page.Scoreboard -> Unit
        }
    }

    fun updateFriendship(playerId: String, accept: Boolean) = runRequest {
        directory.updateFriendship(playerId, accept)
    }

    fun openCompetition(id: String) = runRequest {
        savedCompetition.open(session.authenticated { competitionRepository.competition(it, id) })
        page = Page.CompetitionDetail
        startCompetitionWatch()
    }

    fun createCompetition(name: String, playerIds: List<String>) = runRequest {
        savedCompetition.open(session.authenticated { competitionRepository.createCompetition(it, name, playerIds) })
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
        val activeCredential = session.credential ?: return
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
                    val snapshot = session.authenticated { competitionRepository.competition(it, id) }
                    if (refreshGeneration != generation || session.credential != activeCredential ||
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
                if (refreshGeneration == generation && session.credential == activeCredential &&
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
        val activeCredential = session.credential ?: return@coroutineScope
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
                session.credential == activeCredential) {
                if (activeCredential.isExpired()) {
                    handleRequestError(ApiFailure(401, null, "Sign in again to continue."), "")
                    break
                }
                try {
                    competitionRepository.events(activeCredential.token, id).collect { event ->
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
            session.authenticated { competitionRepository.addCompetitionGame(it, current.summary.id, setup) }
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
            val saved = session.authenticated { competitionRepository.awardPoint(it, current.summary.id, gameId, action) }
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
            session.authenticated { competitionRepository.rematch(it, current.summary.id, source.id) }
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
            val saved = session.authenticated { competitionRepository.abandonGame(it, current.summary.id, game.id) }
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
        directory.saveAvatar(uri)
    }

    suspend fun avatar(path: String) = directory.avatar(path)

    fun endCompetition() = runRequest {
        val id = competition?.summary?.id ?: return@runRequest
        savedCompetition.applyEnd(session.authenticated { competitionRepository.endCompetition(it, id) })
        stopCompetitionRefresh()
    }

    private suspend fun loadCompetitions() {
        competitions = session.authenticated(competitionRepository::competitions)
        directory.load()
    }

    private suspend fun handleRequestError(error: Exception, fallback: String) {
        if (error is ApiFailure && error.requiresSignIn) {
            session.expire()
            resetProfileState()
            message = "Sign in again to continue."
            session.clearStoredCredential()
        } else if (error is ApiFailure && error.code == "REGISTRATION_REQUIRED") {
            session.requireRegistration()
            resetProfileState()
            message = error.message
        } else {
            message = if (error is ApiFailure) error.message else fallback
        }
    }

    private fun resetProfileState() {
        directory.clear()
        competitions = null
        savedCompetition.clear()
        stopCompetitionRefresh()
        page = Page.Competitions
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
