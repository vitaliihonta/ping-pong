package dev.vhonta.pingpong.wear.data

import android.content.Context
import dev.vhonta.pingpong.scoreboard.WatchCommand
import org.json.JSONObject

internal data class PendingWatchCommand(val phoneId: String, val command: WatchCommand, val voice: Boolean = false)

internal class PendingWatchCommandStore(context: Context) {
    private val preferences = context.getSharedPreferences("scoreboard-command", Context.MODE_PRIVATE)

    fun load(): PendingWatchCommand? = preferences.getString("pending", null)?.let {
        runCatching {
            val data = JSONObject(it)
            PendingWatchCommand(
                data.getString("phoneId"), WatchCommand.read(data.getJSONObject("command")), data.optBoolean("voice"),
            )
        }.getOrNull()
    }

    fun save(pending: PendingWatchCommand): Boolean = preferences.edit().putString(
        "pending", JSONObject().put("phoneId", pending.phoneId).put("command", pending.command.json())
            .put("voice", pending.voice).toString(),
    ).commit()

    fun clear() {
        preferences.edit().remove("pending").apply()
    }
}
