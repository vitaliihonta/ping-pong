package dev.vhonta.pingpong.mobile.data.session

import android.net.Uri
import android.util.Base64
import dev.vhonta.pingpong.mobile.data.network.apiOrigin
import dev.vhonta.pingpong.mobile.data.network.requestJson
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom

internal class ManagedOAuth(private val redirectUri: String) {
    private val resourcePath = "/api/session/access"
    private val resource = "$apiOrigin$resourcePath"
    private val random = SecureRandom()

    data class Pending(
        val state: String,
        val verifier: String,
        val clientId: String,
        val tokenEndpoint: String,
    )

    fun start(): Pair<Uri, Pending> {
        val protectedResource = requestJson(
            "$apiOrigin/.well-known/cloudflare-access-protected-resource$resourcePath",
        )
        check(protectedResource.getString("resource") == resource && protectedResource.getBoolean("protected")) {
            "Cloudflare Access is not protecting the Android sign-in route."
        }
        val issuer = protectedResource.getJSONArray("authorization_servers").getString(0)
        val metadata = requestJson("$issuer/.well-known/oauth-authorization-server")
        check(metadata.getString("issuer") == issuer) { "Unexpected Cloudflare OAuth issuer." }
        val registration = JSONObject()
            .put("client_name", "Ping Pong Android")
            .put("redirect_uris", JSONArray().put(redirectUri))
            .put("grant_types", JSONArray().put("authorization_code"))
            .put("response_types", JSONArray().put("code"))
            .put("token_endpoint_auth_method", "none")
        val client = requestJson(
            metadata.getString("registration_endpoint"),
            "application/json",
            registration.toString(),
        )
        val pending = Pending(
            state = randomValue(),
            verifier = randomValue(),
            clientId = client.getString("client_id"),
            tokenEndpoint = metadata.getString("token_endpoint"),
        )
        val challenge = encode(MessageDigest.getInstance("SHA-256").digest(pending.verifier.toByteArray()))
        val authorization = Uri.parse(metadata.getString("authorization_endpoint")).buildUpon()
            .appendQueryParameter("response_type", "code")
            .appendQueryParameter("client_id", pending.clientId)
            .appendQueryParameter("redirect_uri", redirectUri)
            .appendQueryParameter("resource", resource)
            .appendQueryParameter("state", pending.state)
            .appendQueryParameter("code_challenge", challenge)
            .appendQueryParameter("code_challenge_method", "S256")
            .build()
        return authorization to pending
    }

    fun exchange(code: String, pending: Pending): String {
        val form = Uri.Builder()
            .appendQueryParameter("grant_type", "authorization_code")
            .appendQueryParameter("code", code)
            .appendQueryParameter("client_id", pending.clientId)
            .appendQueryParameter("redirect_uri", redirectUri)
            .appendQueryParameter("code_verifier", pending.verifier)
            .appendQueryParameter("resource", resource)
            .build().encodedQuery.orEmpty()
        val token = requestJson(pending.tokenEndpoint, "application/x-www-form-urlencoded", form)
        return token.getString("access_token").also { check(it.isNotBlank()) }
    }

    private fun randomValue(): String = encode(ByteArray(32).also(random::nextBytes))

    private fun encode(bytes: ByteArray): String =
        Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
}
