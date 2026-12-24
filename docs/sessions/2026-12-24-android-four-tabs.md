# 2026-12-24: Android's four tabs, Swipe first

Raymond asked for Swipe as the phone app's main screen, bottom tabs for the views, "swipe, auto apply features, documents, profile", kept simple.

## What changed

- `HireLoopApp.kt`: a `Tab` enum (Swipe, Auto Apply, Documents, Profile), Swipe first and the one shown at sign-in. Back on any other tab goes to Swipe. Each website tab has its own `WebHolder`, ended on sign out.
- `AutoApplyScreen.kt` (new): Submit for me and Tick terms boxes switches over the statistics (`StatsContent`, what was `StatsScreen`). `AppViewModel.setAutoApply` flips the switch at once, reads the server's settings, saves the whole object with the one change, and puts the switch back with the reason if that fails.
- `ProfileScreen.kt` (new): "Signed in as" and Sign out on one line over the website's `/profile`. `WebScreen` takes the page to open (`/resumes` for Documents).
- `HireLoopApi.autoApplySettings`/`saveAutoApplySettings` and `AutoApplySettings` in `core`.
- Emulator tests moved to the new tabs; a new test that sign-in lands on the deck with the four tabs under it.

## Checked

Nothing builds here (Google's Maven and Maven Central are blocked); the core tests and the emulator tests run in CI.

## Open

- The stack the emulator tests start runs `main`'s API, so until the Auto Apply settings change is merged the Auto Apply tab shows that it can't read the settings there.

## Hardening (Dec 24)

- The Auto Apply tab on a server without the settings route (404 "Not Found" or 405) now says the server needs updating, in place of "Not found.". `olderServer` in core tells a missing route from a real 404, with a core test.
