package dev.vhonta.pingpong.wear.ui

import dev.vhonta.pingpong.scoreboard.WatchCommandKind
import dev.vhonta.pingpong.scoreboard.WatchPlayer
import java.text.Normalizer
import java.util.Locale

internal enum class VoiceLanguage(
    val label: String,
    val tag: String,
    val pointPrefix: String,
    val pointSuffixes: Set<String>,
    val undo: String,
    val redo: String,
    val example: String,
    val alternateRedo: String? = null,
) {
    English("English", "en-US", "point for", setOf("one", "1"), "undo point", "redo point",
        "Point for Anna / Anna one", alternateRedo = "restore point"),
    Ukrainian("Українська", "uk-UA", "бал для", setOf("один", "1"), "скасуй бал", "поверни бал",
        "Бал для Анни / Анна один"),
    Czech("Čeština", "cs-CZ", "bod pro", setOf("jedna", "1"), "vrať bod", "obnov bod",
        "Bod pro Annu / Anna jedna"),
}

internal data class VoiceCommand(val kind: WatchCommandKind, val playerId: String? = null)

internal class VoiceCommands(
    private val language: VoiceLanguage,
    players: List<WatchPlayer>,
    aliases: Map<String, String>,
    private val requirePrefix: Boolean,
) {
    private val names = mutableMapOf<String, MutableSet<String>>()
    private val pointForNames = mutableMapOf<String, MutableSet<String>>()

    init {
        for (player in players) {
            val fullName = normalize(player.name)
            val first = fullName.substringBefore(' ')
            val forms = aliases[player.id].orEmpty().split(',').map(::normalize) + listOf(fullName, first)
            for (form in forms.filter { it.isNotBlank() }) {
                names.getOrPut(form, ::mutableSetOf).add(player.id)
                pointForNames.getOrPut(form, ::mutableSetOf).add(player.id)
            }
            inflected(first)?.let { form -> pointForNames.getOrPut(form, ::mutableSetOf).add(player.id) }
        }
    }

    fun resolve(finalTranscripts: List<String>): VoiceCommand? {
        val primary = finalTranscripts.firstOrNull()?.let(::candidates)?.singleOrNull() ?: return null
        return primary.takeIf { finalTranscripts.drop(1).none { text -> candidates(text).any { it != primary } } }
    }

    private fun candidates(transcript: String): Set<VoiceCommand> {
        val text = commandText(transcript) ?: return emptySet()
        when (text) {
            language.undo -> return setOf(VoiceCommand(WatchCommandKind.Undo))
            language.redo, language.alternateRedo -> return setOf(VoiceCommand(WatchCommandKind.Redo))
        }

        val prefix = "${language.pointPrefix} "
        val suffix = text.substringAfterLast(' ')
        val playerIds = mutableSetOf<String>()
        if (text.startsWith(prefix)) playerIds.addAll(pointForNames[text.removePrefix(prefix)].orEmpty())
        if (suffix in language.pointSuffixes) playerIds.addAll(names[text.substringBeforeLast(' ')].orEmpty())
        return playerIds.mapTo(mutableSetOf()) { VoiceCommand(WatchCommandKind.Point, it) }
    }

    private fun commandText(transcript: String): String? {
        val normalized = normalize(transcript)
        if (!requirePrefix) return normalized
        val prefix = listOf("ping pong ", "pingpong ", "пінг понг ", "пінгпонг ").firstOrNull(normalized::startsWith)
        return prefix?.let(normalized::removePrefix)
    }

    private fun inflected(first: String): String? = when (language) {
        VoiceLanguage.English -> null
        VoiceLanguage.Ukrainian -> when {
            first.endsWith('а') -> first.dropLast(1) + if (first.getOrNull(first.length - 2) in ukrainianGenitiveI) "і" else "и"
            first.endsWith("ія") -> first.dropLast(1) + "ї"
            first.endsWith('я') -> first.dropLast(1) + "і"
            else -> null
        }
        VoiceLanguage.Czech -> if (first.endsWith('a')) first.dropLast(1) + "u" else null
    }
}

private val separators = Regex("[^\\p{L}\\p{M}\\p{N}]+")
private val ukrainianGenitiveI = setOf('ж', 'ч', 'ш', 'щ')

private fun normalize(text: String): String = Normalizer.normalize(text.lowercase(Locale.ROOT), Normalizer.Form.NFC)
    .replace(separators, " ")
    .trim()
