package io.github.rlinv1.hireloop.android.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/** The extension's and the web app's colors (frontend/src/shared-ui/tokens.css). */
object Brand {
    val Indigo = Color(0xFF4B3DF5)
    val IndigoDark = Color(0xFF3A2DE0)
    val Tint = Color(0xFFEFEDFF)
    val Ink = Color(0xFF0E1320)
    val Muted = Color(0xFF4A5163)
    val Line = Color(0xFFE7E9EE)
    val Well = Color(0xFFF6F7F9)
    val Mint = Color(0xFF14C08A)
    val MintTint = Color(0xFFE3F8EF)
    val Skip = Color(0xFFD64545)
}

@Composable
fun HireLoopTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Brand.Indigo,
            onPrimary = Color.White,
            primaryContainer = Brand.Tint,
            onPrimaryContainer = Brand.IndigoDark,
            background = Brand.Well,
            onBackground = Brand.Ink,
            surface = Color.White,
            onSurface = Brand.Ink,
            onSurfaceVariant = Brand.Muted,
            outline = Brand.Line,
            secondary = Brand.Mint,
            error = Brand.Skip,
        ),
        content = content,
    )
}
