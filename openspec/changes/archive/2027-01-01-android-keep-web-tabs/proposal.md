## Why

Turning the phone's dark mode on or off, or changing its font size, recreated the Android app's activity. The Documents and Profile tabs then opened their first page again: a half-filled form, the page history and a file being picked were lost (#695).

## What Changes

- The activity handles dark mode, font size and font weight changes itself, as it already did rotations. Compose redraws in the new theme; the status bar and window are recolored by hand, and the website tabs' text size follows the new font size.
- When Android still recreates the activity (a change the app doesn't handle, such as a new language), each website tab's pages and history are kept in memory and opened again in the new view.

## Impact

`android/app` (manifest, `MainActivity`, `ui/Theme.kt`, `ui/WebScreen.kt`, `ui/HireLoopApp.kt`, `AppViewModel`). Two emulator tests in `WebTabTest`. No API change.
