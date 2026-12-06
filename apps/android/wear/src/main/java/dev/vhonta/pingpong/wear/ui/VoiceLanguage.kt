package dev.vhonta.pingpong.wear.ui

internal enum class VoiceLanguage(val label: String, val tag: String, val example: String, val corrections: String) {
    English("English", "en", "Point for Anna / Anna one", "Undo point / Redo point"),
    Ukrainian("Українська", "uk", "Бал для Анни / Анна один", "Скасуй бал / Поверни бал"),
    Czech("Čeština", "cs", "Bod pro Annu / Anna jedna", "Vrať bod / Obnov bod"),
}
