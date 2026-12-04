package dev.vhonta.pingpong.mobile.ui.theme

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.vhonta.pingpong.mobile.app.PingPongModel
import dev.vhonta.pingpong.mobile.data.competitions.CompetitionGameStatus
import dev.vhonta.pingpong.mobile.data.players.Player

private val colors = lightColorScheme(
    primary = Color(UchihaTokens.action),
    onPrimary = Color(UchihaTokens.actionText),
    background = Color(UchihaTokens.panel),
    onBackground = Color(UchihaTokens.text),
    surface = Color(UchihaTokens.card),
    onSurface = Color(UchihaTokens.text),
    onSurfaceVariant = Color(UchihaTokens.mutedText),
    surfaceVariant = Color(UchihaTokens.secondary),
    surfaceContainerLow = Color(UchihaTokens.card),
    surfaceContainerHighest = Color(UchihaTokens.card),
    outline = Color(UchihaTokens.mutedText),
    outlineVariant = Color(UchihaTokens.border),
)

private val baseTypography = Typography()

@Composable
internal fun UchihaTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = colors,
        typography = baseTypography.copy(
            bodyLarge = baseTypography.bodyLarge.copy(fontSize = UchihaTokens.typeBody.sp),
        ),
        shapes = Shapes(
            small = RoundedCornerShape(UchihaTokens.radiusControl.dp),
            medium = RoundedCornerShape(UchihaTokens.radiusCard.dp),
        ),
        content = content,
    )
}

internal enum class UchihaStatus(val label: String, val background: Long, val foreground: Long) {
    Open("Open", UchihaTokens.open, UchihaTokens.openText),
    Ended("Ended", UchihaTokens.ended, UchihaTokens.endedText),
    Live("Live", UchihaTokens.live, UchihaTokens.liveText),
    Finished("Finished", UchihaTokens.finished, UchihaTokens.finishedText),
    Abandoned("Abandoned", UchihaTokens.abandoned, UchihaTokens.abandonedText),
}

internal val CompetitionGameStatus.badge: UchihaStatus
    get() = when (this) {
        CompetitionGameStatus.InProgress -> UchihaStatus.Live
        CompetitionGameStatus.Finished -> UchihaStatus.Finished
        CompetitionGameStatus.Abandoned -> UchihaStatus.Abandoned
    }

@Composable
internal fun StatusBadge(status: UchihaStatus, modifier: Modifier = Modifier) {
    Text(
        status.label,
        modifier = modifier.background(Color(status.background), CircleShape)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        color = Color(status.foreground),
        style = MaterialTheme.typography.labelLarge,
        fontWeight = FontWeight.Bold,
    )
}

@Composable
internal fun PlayerAvatar(model: PingPongModel, player: Player, size: Dp = 32.dp) {
    val url = player.avatarUrl
    val photo by produceState<Bitmap?>(null, url) {
        value = null
        if (url != null) value = model.avatar(url)
    }
    val initials = player.displayName.trim().split(Regex("\\s+")).take(2)
        .joinToString("") { it.take(1) }.uppercase()
    Box(
        modifier = Modifier.size(size).clip(CircleShape).background(Color(UchihaTokens.secondary)),
        contentAlignment = Alignment.Center,
    ) {
        val bitmap = photo
        if (bitmap == null) {
            Text(initials, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        } else {
            Image(bitmap.asImageBitmap(), null, Modifier.matchParentSize(), contentScale = ContentScale.Crop)
        }
    }
}

internal fun playerTint(name: String): Color {
    val palette = UchihaTokens.playerTints
    val hash = name.fold(0u) { value, char -> value * 31u + char.code.toUInt() }
    return Color(palette[(hash % palette.size.toUInt()).toInt()])
}
