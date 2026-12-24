# 2026-12-24: The desktop app's Swipe behind Experimental Features

Raymond said the phone apps are the ones with swipe, and the main app gets it as an experimental feature that users tick on in Settings. The website's Settings > Experimental Features > Swipe (`swipe_deck`, off by default) now gates the desktop app's Swipe too.

## What changed

- `HireLoopApi.swipeDeck` reads `/auto-apply/settings`; a 404 or 405 (a server older than the setting) answers null, which shows Swipe as before.
- `main.ts`: `swipeOn` in the app's state, read at sign-in and by `refreshSwipe` at start, on window focus and when the HireLoop tab is hidden. A change redraws the Go menu and the tray and tells the window (`hireloop:swipe`).
- The window draws no Swipe tab while it is off and opens on HireLoop; a Swipe press from a menu goes to HireLoop then.
- The stand-in answers the settings (Swipe on), and a new e2e test turns it off and on. The stack test turns it on before it signs in.

## Checked

Typecheck, 67 unit tests, the 16 e2e tests against the stand-in (one run had two tests fail under this sandbox's load and pass alone and on the next full run).
