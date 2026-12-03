package dev.vhonta.pingpong.mobile

import android.net.Uri
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom

internal class ManagedOAuth(private val redirectUri: String) {
    private val origin = "https://ping-pong.vhonta.workers.dev"
    private val resource = "$origin/api/health"
    private val random = SecureRandom()

    data class Pending(
        val state: String,
        val verifier: String,
        val clientId: String,
        val tokenEndpoint: String,
    )

    fun start(): Pair<Uri, Pending> {
        val metadata = request("$origin/.well-known/oauth-authorization-server")
        val registration = JSONObject()
            .put("client_name", "Ping Pong Android")
            .put("redirect_uris", JSONArray().put(redirectUri))
            .put("grant_types", JSONArray().put("authorization_code"))
            .put("response_types", JSONArray().put("code"))
            .put("token_endpoint_auth_method", "none")
        val client = request(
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

    fun verifyApi(code: String, pending: Pending) {
        val form = Uri.Builder()
            .appendQueryParameter("grant_type", "authorization_code")
            .appendQueryParameter("code", code)
            .appendQueryParameter("client_id", pending.clientId)
            .appendQueryParameter("redirect_uri", redirectUri)
            .appendQueryParameter("code_verifier", pending.verifier)
            .appendQueryParameter("resource", resource)
            .build().encodedQuery.orEmpty()
        val token = request(pending.tokenEndpoint, "application/x-www-form-urlencoded", form)
        val health = request(resource, bearer = token.getString("access_token"))
        check(health.optString("status") == "ok") { "Unexpected API health response" }
    }

    private fun randomValue(): String = encode(ByteArray(32).also(random::nextBytes))

    private fun encode(bytes: ByteArray): String =
        Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

    private fun request(
        endpoint: String,
        contentType: String? = null,
        body: String? = null,
        bearer: String? = null,
    ): JSONObject {
        val url = URL(endpoint)
        check(url.protocol == "https") { "OAuth endpoints must use HTTPS" }
        val connection = url.openConnection() as HttpURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 10_000
            connection.readTimeout = 10_000
            connection.setRequestProperty("Accept", "application/json")
            if (bearer != null) connection.setRequestProperty("Authorization", "Bearer $bearer")
            if (body != null) {
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", contentType)
                connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val status = connection.responseCode
            check(status in 200..299) { "Request failed (HTTP $status)" }
            return JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        } finally {
            connection.disconnect()
        }
    }
}
