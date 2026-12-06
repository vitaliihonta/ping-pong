package dev.vhonta.pingpong.mobile.app

import android.app.Application
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionRepository
import dev.vhonta.pingpong.mobile.data.invitations.GameInvitation
import dev.vhonta.pingpong.mobile.data.invitations.GameInvitationRepository
import dev.vhonta.pingpong.mobile.data.players.PlayerRepository
import dev.vhonta.pingpong.mobile.data.session.SessionRepository
import dev.vhonta.pingpong.mobile.data.watch.WatchScoreboardBridge
import dev.vhonta.pingpong.mobile.data.watch.WatchVoiceRelay
import dev.vhonta.pingpong.mobile.ui.session.SessionState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

class PingPongApplication : Application() {
    internal val players = PlayerRepository()
    internal val competitions = CompetitionRepository()
    internal val invitations = GameInvitationRepository()
    internal val session by lazy {
        SessionState(SessionRepository(this, "$packageName:/oauth/callback"), players)
    }
    internal val watchScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    internal val watchVoice by lazy { WatchVoiceRelay(session) }
    internal var openWatchInvitation: (suspend (GameInvitation) -> String)? = null
    internal var queuedWatchInvitation: Pair<String, String>? = null
    internal val watchScoreboard by lazy {
        WatchScoreboardBridge(this, watchScope, session, competitions, invitations) { owner, invitation ->
            openWatchInvitation?.invoke(invitation) ?: run {
                queuedWatchInvitation = owner to invitation.id
                "queued"
            }
        }
    }
}
