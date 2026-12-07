package dev.vhonta.pingpong.wear.ui.theme

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.LocalContentColor
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Shapes
import androidx.wear.compose.material3.Typography
import dev.vhonta.pingpong.theme.UchihaTokens

private val colors = ColorScheme(
    primary = Color(UchihaTokens.action),
    onPrimary = Color(UchihaTokens.actionText),
    background = Color(UchihaTokens.header),
    onBackground = Color(UchihaTokens.headerText),
    surfaceContainerLow = Color(UchihaTokens.panel),
    surfaceContainer = Color(UchihaTokens.secondary),
    surfaceContainerHigh = Color(UchihaTokens.card),
    onSurface = Color(UchihaTokens.text),
    onSurfaceVariant = Color(UchihaTokens.mutedText),
    outline = Color(UchihaTokens.mutedText),
    outlineVariant = Color(UchihaTokens.border),
)

private val baseTypography = Typography()
private val typography = baseTypography.copy(
    bodyMedium = baseTypography.bodyMedium.copy(fontSize = UchihaTokens.typeBody.sp),
    displayLarge = baseTypography.displayLarge.copy(fontWeight = FontWeight.Bold),
    displaySmall = baseTypography.displaySmall.copy(fontWeight = FontWeight.Bold),
)

@Composable
internal fun UchihaTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = colors,
        typography = typography,
        shapes = Shapes(
            small = RoundedCornerShape(UchihaTokens.radiusControl.dp),
            medium = RoundedCornerShape(UchihaTokens.radiusCard.dp),
        ),
    ) {
        Box(Modifier.fillMaxSize().background(colors.background)) {
            CompositionLocalProvider(LocalContentColor provides colors.onBackground, content = content)
        }
    }
}
