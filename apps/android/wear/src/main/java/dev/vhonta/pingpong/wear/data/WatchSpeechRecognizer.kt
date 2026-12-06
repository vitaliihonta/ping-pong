package dev.vhonta.pingpong.wear.data

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

internal enum class VoiceProvider(val label: String) {
    Default("Watch default"), OnDevice("On-device"),
}

internal sealed interface SpeechTurn {
    data class Final(val transcripts: List<String>) : SpeechTurn
    data class Failed(val code: Int) : SpeechTurn
    data object Idle : SpeechTurn
    data object Unclear : SpeechTurn
}

internal class VoiceUnavailable(message: String) : Exception(message)

internal class WatchSpeechRecognizer(private val context: Context) {
    suspend fun prepare(provider: VoiceProvider, requestedTag: String): Intent {
        val request = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, requestedTag)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)

        val recognizer = create(provider)
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                val tag = withTimeoutOrNull(4_000L) {
                    checkLanguage(recognizer, request, provider, requestedTag)
                }
                if (tag != null) request.putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
            }
        } finally {
            recognizer.destroy()
        }
        return request
    }

    // Give each listening turn its own callback so a delayed result cannot become a new utterance.
    suspend fun listen(provider: VoiceProvider, request: Intent): SpeechTurn {
        val recognizer = create(provider)
        try {
            return withTimeoutOrNull(30_000L) {
                suspendCancellableCoroutine { continuation ->
                    recognizer.setRecognitionListener(object : RecognitionListener {
                        private var heardSpeech = false

                        override fun onReadyForSpeech(params: Bundle?) = Unit
                        override fun onBeginningOfSpeech() { heardSpeech = true }
                        override fun onRmsChanged(rmsdB: Float) = Unit
                        override fun onBufferReceived(buffer: ByteArray?) = Unit
                        override fun onEndOfSpeech() = Unit
                        override fun onPartialResults(partialResults: Bundle?) = Unit
                        override fun onEvent(eventType: Int, params: Bundle?) = Unit

                        override fun onResults(results: Bundle?) {
                            finish(SpeechTurn.Final(results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()))
                        }

                        override fun onError(error: Int) {
                            finish(when (error) {
                                SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> SpeechTurn.Idle
                                SpeechRecognizer.ERROR_NO_MATCH -> if (heardSpeech) SpeechTurn.Unclear else SpeechTurn.Idle
                                else -> SpeechTurn.Failed(error)
                            })
                        }

                        private fun finish(result: SpeechTurn) {
                            if (continuation.isActive) continuation.resume(result)
                        }
                    })
                    recognizer.startListening(request)
                }
            } ?: SpeechTurn.Idle
        } finally {
            recognizer.destroy()
        }
    }

    private fun create(provider: VoiceProvider): SpeechRecognizer = when (provider) {
        VoiceProvider.Default -> {
            if (!SpeechRecognizer.isRecognitionAvailable(context)) throw VoiceUnavailable("Speech recognition is unavailable on this watch.")
            SpeechRecognizer.createSpeechRecognizer(context)
        }
        VoiceProvider.OnDevice -> {
            if (Build.VERSION.SDK_INT < 31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) {
                throw VoiceUnavailable("On-device recognition is unavailable. Try Watch default.")
            }
            SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
        }
    }

    @androidx.annotation.RequiresApi(33)
    private suspend fun checkLanguage(
        recognizer: SpeechRecognizer,
        request: Intent,
        provider: VoiceProvider,
        requestedTag: String,
    ): String? = suspendCancellableCoroutine { continuation ->
        recognizer.checkRecognitionSupport(request, context.mainExecutor, object : RecognitionSupportCallback {
            override fun onSupportResult(support: RecognitionSupport) {
                if (!continuation.isActive) return
                val ready = support.installedOnDeviceLanguages +
                    if (provider == VoiceProvider.Default) support.onlineLanguages else emptyList()
                val language = Locale.forLanguageTag(requestedTag).language
                val tag = ready.firstOrNull { it.equals(requestedTag, ignoreCase = true) }
                    ?: ready.firstOrNull { Locale.forLanguageTag(it).language == language }
                if (tag != null) {
                    continuation.resume(tag)
                    return
                }

                val downloadable = support.supportedOnDeviceLanguages + support.pendingOnDeviceLanguages
                val message = if (downloadable.any { Locale.forLanguageTag(it).language == language }) {
                    "Install this speech language on the watch or try another recognizer."
                } else {
                    "This recognizer doesn't support the selected language."
                }
                continuation.resumeWithException(VoiceUnavailable(message))
            }

            override fun onError(error: Int) {
                if (!continuation.isActive) return
                // Some providers only report language support when listening starts.
                if (error == SpeechRecognizer.ERROR_CANNOT_CHECK_SUPPORT) continuation.resume(null)
                else continuation.resumeWithException(VoiceUnavailable(speechErrorMessage(error)))
            }
        })
    }
}

internal fun speechErrorMessage(code: Int): String = when (code) {
    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Allow microphone access to use voice scoring."
    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED -> "This recognizer doesn't support the selected language."
    SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> "The selected speech language isn't installed on this watch."
    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech recognition lost its network connection."
    SpeechRecognizer.ERROR_TOO_MANY_REQUESTS -> "The recognizer limited voice requests. Try again or switch recognizers."
    SpeechRecognizer.ERROR_AUDIO -> "The recognizer couldn't use the microphone."
    else -> "Speech recognition stopped. Try again or switch recognizers."
}
