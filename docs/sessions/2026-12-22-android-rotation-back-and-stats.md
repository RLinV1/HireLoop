# 2026-12-22: Android app, rotation, Back and statistics

Branch `fix/android-rotation-back-and-stats`. Round 2 of the Android work Raymond asked for (plan, implement, test, security audit, fixes, merge when CI is green).

## What changed

- `android:configChanges` on `MainActivity`: a rotation, fold or keyboard keeps the activity, so the HireLoop tab's page isn't reloaded.
- Back on Swipe or Statistics goes to the HireLoop tab.
- Statistics: an In progress row (`Stats.inProgress`), as the web app's In Progress stage.
- `JobFormat.posted` counts a posting's time on the phone's calendar, not its UTC date.

## Security pass

Nothing found: no new network, storage or WebView setting. `configChanges` only stops the activity from being rebuilt.

## Tests

- `core`: `StatsTest` (in progress), `JobFormatTest` (posted in New York vs UTC).
- Emulator: `WebTabTest` (rotation keeps the activity, view and URL; Back from Statistics), `StatsTest` (In progress row).

## Left

- The deck has Date Posted only (`android/CLAUDE.md`, Open).

## Pick up

`./gradlew :core:test -Phireloop.coreOnly=true` from `android/`.
