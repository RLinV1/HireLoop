## Why

Raymond asked for dark mode. The website now has a dark theme (PR #233), so the desktop app, which shows the website, follows it and offers its own switch.

## What Changes

- View > Appearance: System, Light or Dark, kept in the app's settings. It sets the theme every page in the app reports, so the Swipe and Statistics screens and the HireLoop website switch together.
- The app's own screens get the website's dark palette.
- The stack test signs in to the website in dark and keeps pictures of its main screens.

Pull request: `feat(desktop): dark mode that follows the computer or View > Appearance`.

## Impact

- `desktop/src/core/appearance.ts`, `src/main/main.ts`, `src/main/settings.ts`, `src/renderer/styles.css`, tests, `desktop-stack.yml` (one artifact upload), docs.
