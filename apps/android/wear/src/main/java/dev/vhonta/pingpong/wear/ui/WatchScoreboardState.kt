package dev.vhonta.pingpong.wear.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.vhonta.pingpong.scoreboard.WatchCommand
import dev.vhonta.pingpong.scoreboard.WatchCommandKind
import dev.vhonta.pingpong.scoreboard.WatchGame
import dev.vhonta.pingpong.scoreboard.WatchSnapshot
import dev.vhonta.pingpong.scoreboard.uuid
import dev.vhonta.pingpong.wear.data.InvitationPhoneClient
import dev.vhonta.pingpong.wear.data.PendingWatchCommand
import dev.vhonta.pingpong.wear.data.PendingWatchCommandStore
import dev.vhonta.pingpong.wear.data.ScoreboardPhoneClient
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject

internal data class WatchInvitation(val id: String, val phoneId: String, val game: WatchGame?, val name: String?)
private const val REFRESHING_SCORE = "Refreshing score…"

internal class WatchScoreboardState(
    private val scope: CoroutineScope,
    private val phone: ScoreboardPhoneClient,
    private val invitations: InvitationPhoneClient,
    private val commandStore: PendingWatchCommandStore,
    private val announceSwitchHands: () -> Unit,
    private val stopSwitchHands: () -> Unit,
    private val pendingVoiceActionId: (WatchGame) -> String?,
) {
    var created by mutableStateOf<WatchGame?>(null)
        private set
    var invitation by mutableStateOf<WatchInvitation?>(null)
        private set
    var selected by mutableStateOf<WatchGame?>(null)
        private set
    var snapshot by mutableStateOf<WatchSnapshot?>(null)
        private set
    var connection by mutableStateOf<String?>("Connecting to phone…")
        private set
    var feedback by mutableStateOf<String?>(null)
        private set
    var busy by mutableStateOf(false)
        private set
    var switchHandsVisible by mutableStateOf(false)
        private set
    var snapshotReads by mutableLongStateOf(0L)
        private set

    private var phoneId: String? = null
    private var phoneReachable = false
    private var accountId by mutableStateOf<String?>(null)
    private var pending by mutableStateOf(commandStore.load())
    private var rejectedCorrection by mutableStateOf<Pair<WatchGame, Long>?>(null)
    private var reconcile = pending != null
    private var generation = 0
    private var viewRevision: Long? = null
    private var highestViewedPoints = 0L
    private var poll: Job? = null
    private var reading: Job? = null
    private var action: Job? = null
    private var switchHandsTimer: Job? = null
    private var stopListening: (() -> Unit)? = null
    private val refresh = Channel<Unit>(Channel.CONFLATED)

    val pendingGame: WatchGame?
        get() = pending?.command?.game?.takeIf { it.accountId == accountId }
    val canWrite get() = connection == null && !busy && pending == null
    val canRetry get() = connection == null && !busy && pendingGame == selected && pendingGame != null
    val voiceGame: WatchGame?
        get() = snapshot?.takeIf {
            it.organizer && it.game == selected && it.game.accountId == accountId &&
                (connection == null || connection == REFRESHING_SCORE) &&
                (it.canScore || it.undo?.let { target -> target.label != "Abandon game" } == true)
        }?.game
    val voicePhoneId get() = phoneId.takeIf { voiceGame != null }

    fun refreshVoiceScore(confirmed: WatchSnapshot? = null) {
        if (confirmed == null || !applySnapshot(confirmed, fromRead = false)) refresh.trySend(Unit)
    }

    private fun showSwitchHands() {
        switchHandsTimer?.cancel()
        switchHandsVisible = true
        announceSwitchHands()
        switchHandsTimer = scope.launch {
            delay(3_000)
            switchHandsVisible = false
        }
    }

    private fun clearSwitchHands() {
        switchHandsTimer?.cancel()
        switchHandsVisible = false
        stopSwitchHands()
    }

    fun start() {
        if (poll?.isActive == true) return
        stopListening = phone.listen { source ->
            if (source == phoneId && selected != null) refresh.trySend(Unit)
        }
        poll = scope.launch {
            while (true) {
                val started = generation
                if (!busy) {
                    val read = launch {
                        try {
                            readPhone(started)
                        } catch (_: TimeoutCancellationException) {
                            if (started == generation) disconnected()
                        } catch (cancelled: CancellationException) {
                            throw cancelled
                        } catch (_: Exception) {
                            if (started == generation) disconnected()
                        }
                    }
                    reading = read
                    read.join()
                    reading = null
                }
                withTimeoutOrNull(4_000L) { refresh.receive() }
            }
        }
    }

    fun stop() {
        generation++
        clearSwitchHands()
        poll?.cancel()
        phoneReachable = false
        action?.cancel()
        stopListening?.invoke()
        stopListening = null
        connection = "Connecting to phone…"
        if (pending != null) reconcile = true
    }

    fun select(game: WatchGame) {
        if (busy || game.accountId != accountId || connection != null) return
        generation++
        reading?.cancel()
        clearSwitchHands()
        selected = game
        snapshot = null
        highestViewedPoints = 0L
        viewRevision = null
        feedback = null
        connection = "Loading game…"
        refresh.trySend(Unit)
    }

    fun showOffers() {
        if (busy) return
        generation++
        reading?.cancel()
        clearSwitchHands()
        selected = null
        snapshot = null
        viewRevision = null
        created = null
        invitation = null
        feedback = null
        connection = "Connecting to phone…"
        refresh.trySend(Unit)
    }

    private suspend fun readPhone(started: Int) {
        val current = phoneId.takeIf { selected != null && phoneReachable }
            ?: phone.find(phoneId ?: pending?.phoneId)?.id
        if (started != generation) return
        if (current == null) {
            val legacy = invitations.pending()
            if (started == generation) {
                val legacyPhone = legacy.phoneId
                if (legacyPhone == null) {
                    disconnected()
                } else if (selected != null) {
                    disconnected()
                } else {
                    accountId = null
                    created = null
                    invitation = legacy.invitationId?.let { WatchInvitation(it, legacyPhone, null, null) }
                    connection = "Update Ping Pong on your phone to use the watch scoreboard."
                }
            }
            return
        }
        val previousPhone = phoneId ?: pending?.phoneId
        if (previousPhone != null && previousPhone != current) clearAccount()
        phoneId = current
        phoneReachable = true
        val game = selected
        if (game == null) {
            val reply = phone.request(current, "offers")
            if (started == generation) readOffers(current, reply)
            return
        }

        val request = game.json().put("pendingVoiceActionId", pendingVoiceActionId(game))
        val reply = phone.request(current, "snapshot", request)
        if (started != generation) return
        when (reply.getString("status")) {
            "ok" -> {
                val saved = WatchSnapshot.read(reply.getJSONObject("snapshot"))
                if (!applySnapshot(saved, fromRead = true) || selected != game) return
                val unconfirmed = pending
                if (reconcile && unconfirmed?.phoneId == current && unconfirmed.command.game == game) {
                    reconcile = false
                    send(unconfirmed, automatic = true)
                }
            }
            "missing", "rejected" -> {
                clearSwitchHands()
                snapshot = null
                if (pending?.command?.game == game) clearPending()
                connection = "This game is unavailable on the watch."
            }
            else -> handleStatus(reply)
        }
    }

    private fun applySnapshot(saved: WatchSnapshot, fromRead: Boolean): Boolean {
        val game = selected ?: return false
        val previous = snapshot
        if (saved.game != game || game.accountId != accountId || saved.revision < (previous?.revision ?: 0L)) return false
        val baseline = viewRevision ?: saved.revision.also { viewRevision = it }
        if (saved.dismissalRevision?.let { it > baseline && it <= saved.revision } == true) {
            if (pending?.command?.kind == WatchCommandKind.Finish && pendingGame == game) clearPending()
            showOffers()
            return true
        }
        val followingGame = previous != null && saved.revision > previous.revision &&
            (connection == null || connection == REFRESHING_SCORE)
        snapshot = saved
        if (fromRead) snapshotReads++
        connection = null
        val totalPoints = saved.players.sumOf { it.score }
        if (saved.result != null) {
            clearSwitchHands()
        } else if (followingGame && saved.switchHands && totalPoints > highestViewedPoints) {
            showSwitchHands()
        }
        highestViewedPoints = maxOf(highestViewedPoints, totalPoints)
        return true
    }

    private fun readOffers(currentPhoneId: String, reply: JSONObject) {
        if (reply.getString("status") != "ok") {
            handleStatus(reply)
            return
        }
        val owner = reply.uuid("accountId")
        if ((accountId != null && accountId != owner) ||
            pending?.command?.game?.accountId?.let { it != owner } == true
        ) clearAccount()
        accountId = owner
        created = reply.optJSONObject("created")?.let(WatchGame::read)?.takeIf { it.accountId == owner }
        invitation = reply.optJSONObject("invited")?.let {
            val game = WatchGame.read(it)
            if (game.accountId != owner) null
            else WatchInvitation(it.uuid("invitationId"), currentPhoneId, game, it.getString("competitionName"))
        }
        connection = null
    }

    fun openOnPhone(invitation: WatchInvitation) {
        if (busy || this.invitation != invitation) return
        if (invitation.game != null && connection != null) return
        busy = true
        generation++
        action = scope.launch {
            try {
                val result = if (invitation.game != null) {
                    val reply = phone.request(
                        invitation.phoneId, "open_on_phone", invitation.game.json().put("invitationId", invitation.id),
                    )
                    reply.getString("status")
                } else invitations.open(invitation.phoneId, invitation.id)
                if (result == "opened") this@WatchScoreboardState.invitation = null
                feedback = when (result) {
                    "opened" -> "Game opened on phone"
                    "queued" -> "Open the invitation in Ping Pong on your phone"
                    "account_changed", "signed_out" -> {
                        clearAccount()
                        null
                    }
                    else -> "Could not open the game on phone"
                }
            } catch (_: TimeoutCancellationException) {
                feedback = "Could not open the game on phone"
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                feedback = "Could not open the game on phone"
            } finally {
                busy = false
                refresh.trySend(Unit)
            }
        }
    }

    fun award(displayed: WatchSnapshot, playerId: String) {
        if (displayed != snapshot || !displayed.canScore || displayed.players.none { it.id == playerId }) return
        submit(displayed, WatchCommandKind.Point, playerId)
    }

    fun correct(displayed: WatchSnapshot, kind: WatchCommandKind) {
        if (displayed != snapshot) return
        val target = correctionTarget(displayed, kind) ?: return
        val version = displayed.historyVersion ?: return
        submit(displayed, kind, target.targetId, version)
    }

    fun finish(displayed: WatchSnapshot) {
        val version = displayed.historyVersion ?: return
        if (displayed != snapshot || !displayed.canFinish) return
        submit(displayed, WatchCommandKind.Finish, displayed.game.gameId, version)
    }

    fun correctionTarget(displayed: WatchSnapshot, kind: WatchCommandKind) =
        if (rejectedCorrection == (displayed.game to displayed.historyVersion)) null
        else when (kind) {
            WatchCommandKind.Undo -> displayed.undo
            WatchCommandKind.Redo -> displayed.redo
            WatchCommandKind.Point, WatchCommandKind.Finish -> null
        }

    private fun submit(displayed: WatchSnapshot, kind: WatchCommandKind, targetId: String, version: Long? = null) {
        val device = phoneId ?: return
        if (!canWrite || displayed.game != selected || displayed.game.accountId != accountId) return
        val command = WatchCommand(displayed.game, UUID.randomUUID().toString(), kind, targetId, version)
        val unconfirmed = PendingWatchCommand(device, command)
        if (!commandStore.save(unconfirmed)) {
            feedback = "Could not save the game action. Try again."
            return
        }
        pending = unconfirmed
        send(unconfirmed, automatic = false)
    }

    fun retry() {
        val unconfirmed = pending ?: return
        if (!canRetry || unconfirmed.phoneId != phoneId) return
        send(unconfirmed, automatic = false)
    }

    private fun send(unconfirmed: PendingWatchCommand, automatic: Boolean) {
        busy = true
        generation++
        if (!automatic) reading?.cancel()
        feedback = null
        action = scope.launch {
            var confirmed: WatchSnapshot? = null
            try {
                val reply = phone.request(unconfirmed.phoneId, "command", unconfirmed.command.json())
                when (reply.getString("status")) {
                    "saved" -> {
                        if (reply.optString("actionId") == unconfirmed.command.actionId) {
                            clearPending()
                            confirmed = reply.savedWatchSnapshot()
                        } else uncertain(automatic)
                    }
                    "invalid", "missing", "rejected" -> {
                        val code = reply.optString("code")
                        if (code == "STALE_GAME_HISTORY" || code == "GAME_HISTORY_LOCKED") {
                            val command = unconfirmed.command
                            command.expectedSequence?.let { rejectedCorrection = command.game to it }
                        }
                        clearPending()
                        feedback = reply.optString("message").ifBlank { "This score change is unavailable." }
                    }
                    "account_changed", "signed_out" -> handleStatus(reply)
                    else -> uncertain(automatic)
                }
            } catch (_: TimeoutCancellationException) {
                uncertain(automatic)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                uncertain(automatic)
            } finally {
                busy = false
                if (confirmed?.let { applySnapshot(it, fromRead = false) } != true) {
                    if (connection == null) connection = REFRESHING_SCORE
                    refresh.trySend(Unit)
                }
            }
        }
    }

    private fun handleStatus(reply: JSONObject) {
        when (reply.getString("status")) {
            "signed_out" -> {
                clearAccount()
                connection = "Sign in to Ping Pong on your phone."
            }
            "account_changed" -> {
                clearAccount()
                connection = "Connecting to phone…"
                refresh.trySend(Unit)
            }
            else -> disconnected()
        }
    }

    private fun uncertain(automatic: Boolean) {
        if (!automatic) reconcile = true
        feedback = if (pending?.command?.kind == WatchCommandKind.Finish) "Finish unconfirmed" else "Score change unconfirmed"
        connection = "Checking connection…"
    }

    private fun disconnected() {
        phoneReachable = false
        clearSwitchHands()
        if (connection == null && pending != null) reconcile = true
        connection = if (snapshot == null) "Could not reach the phone" else "Phone disconnected. Score may be out of date."
        if (selected == null) {
            created = null
            invitation = null
        }
    }

    private fun clearAccount() {
        clearSwitchHands()
        accountId = null
        selected = null
        snapshot = null
        viewRevision = null
        created = null
        invitation = null
        feedback = null
        rejectedCorrection = null
        clearPending()
    }

    private fun clearPending() {
        reconcile = false
        pending = null
        commandStore.clear()
    }
}

internal fun JSONObject.savedWatchSnapshot(): WatchSnapshot? =
    optJSONObject("snapshot")?.let { runCatching { WatchSnapshot.read(it) }.getOrNull() }
