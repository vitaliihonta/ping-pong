package dev.vhonta.pingpong.mobile.data.session

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import android.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject
import java.io.File
import java.security.KeyStore

internal data class Credential(val token: String, val expiresAt: Long?) {
    fun isExpired(): Boolean = expiresAt?.let { it <= System.currentTimeMillis() } ?: false
}

internal class CredentialStore(context: Context) {
    private val file = AtomicFile(File(context.noBackupFilesDir, "access-credential"))
    private val alias = "ping-pong-access"

    fun load(): Credential? {
        return try {
            val saved = JSONObject(file.readFully().toString(Charsets.UTF_8))
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, decode(saved.getString("iv"))))
            val payload = JSONObject(cipher.doFinal(decode(saved.getString("data"))).toString(Charsets.UTF_8))
            Credential(
                payload.getString("token"),
                if (payload.isNull("expiresAt")) null else payload.getLong("expiresAt"),
            )
        } catch (_: Exception) {
            clear()
            null
        }
    }

    fun save(credential: Credential) {
        val payload = JSONObject().put("token", credential.token).put("expiresAt", credential.expiresAt)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val saved = JSONObject()
            .put("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .put("data", Base64.encodeToString(cipher.doFinal(payload.toString().toByteArray(Charsets.UTF_8)), Base64.NO_WRAP))
        val output = file.startWrite()
        try {
            output.write(saved.toString().toByteArray(Charsets.UTF_8))
            file.finishWrite(output)
        } catch (error: Exception) {
            file.failWrite(output)
            throw error
        }
    }

    fun clear() { file.delete() }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return store.getKey(alias, null) as? SecretKey ?: KeyGenerator
            .getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            .apply {
                init(
                    KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .build(),
                )
            }
            .generateKey()
    }

    private fun decode(value: String): ByteArray = Base64.decode(value, Base64.NO_WRAP)
}
