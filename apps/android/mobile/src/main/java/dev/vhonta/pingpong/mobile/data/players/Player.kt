package dev.vhonta.pingpong.mobile.data.players

internal data class Player(val id: String, val displayName: String, val avatarUrl: String? = null)

internal enum class FriendshipStatus(val value: String) {
    Incoming("incoming"),
    Outgoing("outgoing"),
    Friends("friends"),
}

internal data class Relationship(val playerId: String, val status: FriendshipStatus)
internal data class Account(val email: String, val player: Player?)
