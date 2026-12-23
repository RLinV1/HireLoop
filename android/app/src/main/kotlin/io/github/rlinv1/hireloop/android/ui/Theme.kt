package io.github.rlinv1.hireloop.android.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * The web app's colors, light and dark (frontend/src/shared-ui/tokens.css
 * and frontend/src/app/theme-dark.css), by the role each plays here.
 */
@Immutable
data class BrandColors(
    /** --color-brand: fills, the current week's bar. */
    val indigo: Color,
    /** --color-brand-ink: words on [tint]. */
    val indigoDark: Color,
    /** --color-brand-tint: badges, the avatar, a highlighted tile. */
    val tint: Color,
    /** --color-ink: headings and body words. */
    val ink: Color,
    /** --color-ink-meta: secondary words. */
    val muted: Color,
    /** --color-border: card edges. */
    val line: Color,
    /** The page behind the cards (light: --color-well; dark: --color-canvas). */
    val well: Color,
    /** --color-panel: cards and tiles. */
    val panel: Color,
    /** Apply: --color-positive (light) or --color-positive-ink (dark), white words on it. */
    val mint: Color,
    val mintTint: Color,
    /** Skip and Needs you: --color-danger. */
    val skip: Color,
)

val LightBrand = BrandColors(
    indigo = Color(0xFF4B3DF5),
    indigoDark = Color(0xFF3A2DE0),
    tint = Color(0xFFEFEDFF),
    ink = Color(0xFF0E1320),
    muted = Color(0xFF4A5163),
    line = Color(0xFFE7E9EE),
    well = Color(0xFFF6F7F9),
    panel = Color(0xFFFFFFFF),
    mint = Color(0xFF14C08A),
    mintTint = Color(0xFFE3F8EF),
    skip = Color(0xFFD64545),
)

val DarkBrand = BrandColors(
    indigo = Color(0xFF7065FF),
    indigoDark = Color(0xFFAAA3FF),
    tint = Color(0xFF26224F),
    ink = Color(0xFFE9EBF1),
    muted = Color(0xFFA2AABA),
    line = Color(0xFF2A2F3A),
    well = Color(0xFF0F1117),
    panel = Color(0xFF171A22),
    mint = Color(0xFF1A9A69),
    mintTint = Color(0xFF10291F),
    skip = Color(0xFFE9505F),
)

private val LocalBrand = staticCompositionLocalOf { LightBrand }

/** The current theme's colors: light or dark, as the phone is set. */
object Brand {
    val Indigo: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.indigo
    val IndigoDark: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.indigoDark
    val Tint: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.tint
    val Ink: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.ink
    val Muted: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.muted
    val Line: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.line
    val Well: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.well
    val Panel: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.panel
    val Mint: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.mint
    val MintTint: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.mintTint
    val Skip: Color @Composable @ReadOnlyComposable get() = LocalBrand.current.skip
}

/** Light or dark as the phone is set, as the website's System choice follows the computer. */
@Composable
fun HireLoopTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val b = if (dark) DarkBrand else LightBrand
    val scheme = if (dark) {
        darkColorScheme(
            primary = b.indigo,
            onPrimary = Color.White,
            primaryContainer = b.tint,
            onPrimaryContainer = b.indigoDark,
            background = b.well,
            onBackground = b.ink,
            surface = b.panel,
            onSurface = b.ink,
            surfaceVariant = b.panel,
            onSurfaceVariant = b.muted,
            surfaceContainerHigh = b.panel,
            surfaceContainer = b.panel,
            outline = b.line,
            secondary = b.mint,
            error = b.skip,
        )
    } else {
        lightColorScheme(
            primary = b.indigo,
            onPrimary = Color.White,
            primaryContainer = b.tint,
            onPrimaryContainer = b.indigoDark,
            background = b.well,
            onBackground = b.ink,
            surface = b.panel,
            onSurface = b.ink,
            onSurfaceVariant = b.muted,
            outline = b.line,
            secondary = b.mint,
            error = b.skip,
        )
    }
    CompositionLocalProvider(LocalBrand provides b) {
        MaterialTheme(colorScheme = scheme, content = content)
    }
}
