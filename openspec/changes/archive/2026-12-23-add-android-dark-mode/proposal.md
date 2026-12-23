## Why

Raymond asked for dark mode. The website and the iOS app have it now, and
the Android app was light only.

## What Changes

- The app follows the phone's dark mode, with the website's dark palette
  (`theme-dark.css`) for every color the app draws.
- A dark window theme for night mode, so the window isn't white before the
  first frame, and so the HireLoop tab's web view tells the website
  `prefers-color-scheme: dark` (the website's System theme turns dark).
- The web view's own background is see-through, so it doesn't flash white
  while a page loads.

## Capabilities

### Modified Capabilities

- `android-app`: the app follows the phone's dark mode.

## Impact

- `android/` only (`ui/Theme.kt`, the screens' white panels, `values-night`
  resources, the web view, an emulator test, docs).
