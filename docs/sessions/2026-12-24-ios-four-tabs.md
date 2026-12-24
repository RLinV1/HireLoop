# 2026-12-24: iOS's four tabs, Swipe first

The iOS twin of the Android change: Swipe as the main screen, then Auto Apply, Documents and Profile, as Raymond asked ("simplicity is the best").

## What changed

- `HireLoopApp.swift`: the tab bar in the new order; `Tab` is `swipe, autoApply, documents, profile`. Opening Auto Apply reads the statistics and the settings.
- `AutoApplyView.swift` (was `StatsView.swift`): the two switches over the statistics. `AppModel.setAutoApply` flips the switch at once, reads the server's settings, saves the whole object with the one change, and puts the switch back with the reason if that fails.
- `ProfileView.swift` (new): "Signed in as" and Sign out over the website's `/profile`. `WebHolder` takes the page it opens; the model keeps two (`documents`, `profile`), both reset at sign out.
- `HireLoopCore`: `AutoApplySettings`, `autoApplySettings`, `saveAutoApplySettings` (sorted-key JSON).
- UI tests: the tab bar's order, the Submit for me switch saved on the stand-in server (which gained the settings routes), and the other tests moved to the new tabs.

## Checked

HireLoopCore's 59 tests in `swift:6.0-noble`. The app and the UI tests build and run in CI only (macOS).

## Hardening (Dec 24)

- The Auto Apply tab on a server without the settings route (404 "Not Found" or 405) now says the server needs updating, in place of the bare error. `Error.olderServer` in HireLoopCore tells a missing route from a real 404, with a core test (60 pass).
