package io.github.rlinv1.hireloop.android.ui

import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.View
import android.view.Window
import android.view.WindowInsetsController
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb

/**
 * The web app's colors, light and dark (frontend/src/shared-ui/tokens.css
 * and frontend/src/app/theme-dark.css), by the role each plays here.
 */
@Immutable
data class BrandColors(
    /** --color-brand: fills, the current week's bar. */
    val indigo: Color,
    val indigoWords: Color,
    /** --color-brand-ink: words on [tint]. */
    val indigoDark: Color,
    /** --color-brand-tint: badges, the avatar, a highlighted tile. */
    val tint: Color,
    /** --color-ink: headings and body words. */
    val ink: Color,
    /** --color-ink-meta: secondary words. */
    val muted: Color,
    /** Card edges (light: --color-border-surface). */
    val line: Color,
    /** The page behind the cards (light: --color-well; dark: --color-canvas). */
    val well: Color,
    /** --color-panel: cards and tiles. */
    val panel: Color,
    /** Apply: --color-positive-ink in light, a mid green in dark: a white tick on it, or a mark on [panel]. */
    val mint: Color,
    val mintTint: Color,
    /** Skip and Needs you: --text-color-danger. */
    val skip: Color,
)

val LightBrand = BrandColors(
    indigo = Color(0xFF4B3DF5),
    indigoWords = Color(0xFF4B3DF5),
    indigoDark = Color(0xFF3A2DE0),
    tint = Color(0xFFEFEDFF),
    ink = Color(0xFF0E1320),
    muted = Color(0xFF4A5163),
    line = Color(0xFFBDBDBD),
    well = Color(0xFFF6F7F9),
    panel = Color(0xFFFFFFFF),
    mint = Color(0xFF107A52),
    mintTint = Color(0xFFE3F8EF),
    skip = Color(0xFFC02A3D),
)

val DarkBrand = BrandColors(
    indigo = Color(0xFF6256F2),
    indigoWords = Color(0xFFB0A9FF),
    indigoDark = Color(0xFFC2BCFF),
    tint = Color(0xFF26224F),
    ink = Color(0xFFF8F9FC),
    muted = Color(0xFFC0C7D4),
    line = Color(0xFF3A4152),
    well = Color(0xFF090A0F),
    panel = Color(0xFF191C26),
    mint = Color(0xFF1A9A69),
    mintTint = Color(0xFF10291F),
    skip = Color(0xFFFF8D98),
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

@Composable
fun brandButtonColors(): ButtonColors =
    ButtonDefaults.buttonColors(containerColor = Brand.Indigo, contentColor = Color.White)

/** Light or dark as the phone is set, as the website's System choice follows the computer. */
@Composable
fun HireLoopTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val b = if (dark) DarkBrand else LightBrand
    val scheme = if (dark) {
        darkColorScheme(
            primary = b.indigoWords,
            onPrimary = b.well,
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

/**
 * The window's own colors, which `res/values-night/themes.xml` sets only when
 * the activity starts. Dark mode no longer recreates the activity (the
 * manifest's `configChanges`, #695), so the status bar's color and icons and
 * the window behind Compose follow the phone from here instead.
 */
@Composable
fun WindowColors(window: Window, dark: Boolean = isSystemInDarkTheme()) {
    val well = (if (dark) DarkBrand else LightBrand).well.toArgb()
    SideEffect {
        window.setBackgroundDrawable(ColorDrawable(well))
        @Suppress("DEPRECATION")
        window.statusBarColor = well
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
            window.insetsController?.setSystemBarsAppearance(if (dark) 0 else light, light)
        } else {
            @Suppress("DEPRECATION")
            val flags = window.decorView.systemUiVisibility
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = if (dark) {
                flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
            } else {
                flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
            }
        }
    }
}
