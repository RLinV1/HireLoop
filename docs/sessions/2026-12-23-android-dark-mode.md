# 2026-12-23: Android, dark mode

Branch `feat/android-dark-mode`. Round 9. Raymond asked for dark mode on Dec 22; the website (its dark mode PR) and iOS have it, so Android follows.

## What changed

- `ui/Theme.kt`: `BrandColors`, with `LightBrand` (tokens.css) and `DarkBrand` (theme-dark.css: canvas, panel, ink, ink-meta, brand, brand-ink, brand-tint, border, positive-ink, positive-tint, danger). `Brand.X` reads the current one; `HireLoopTheme` picks by `isSystemInDarkTheme()`.
- The swipe card, the Skip button and the Statistics tiles use `Brand.Panel` instead of white.
- `res/values-night`: a dark window theme and page color. The web view's background is transparent.

## Security pass

No new input, storage or network path. Nothing found.

## Tests

- Emulator: `WebTabTest.aDarkPhoneGetsTheDarkThemeAndTheWebsiteSeesIt` (dark mode on through `cmd uimode`, the Statistics tab's screenshot is dark, `matchMedia('(prefers-color-scheme: dark)')` is true in the web view; dark mode off again after).

## Left

- Switching dark mode while the app is open rebuilds the activity, which reloads the HireLoop tab's page.
