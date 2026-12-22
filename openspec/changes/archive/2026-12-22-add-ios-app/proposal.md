## Why

HireLoop has an Android app for swiping on matches and checking statistics,
but nothing for iPhone. Raymond asked for an iOS app polished to match it
(2026-12-22).

## What Changes

- New `ios/` folder: a SwiftUI app for iPhone and iPad (iOS 17 or later)
  with the Android app's three tabs. **HireLoop** shows the website itself
  in an in-app view. **Swipe** deals the auto-apply matches: right queues a
  job, left skips it, Undo takes back the last swipe, and Date Posted
  narrows the deck as on the Jobs page. **Statistics** counts the
  applications.
- `ios/HireLoopCore`: a Swift package with the API client, address checks,
  the swipe deck, statistics and the card's wording, unit tested with
  `swift test`.
- `.github/workflows/ios.yml`: core tests, UI tests on an iPhone simulator
  against a stand-in API (`ios/e2e/fake_server.py`), and an unsigned device
  build kept as the run's artifact.
- No backend change: the app uses the routes the Android app and the
  extension already use.

Type and scope: `feat(ios)`.

Out of scope: App Store listing, code signing, Google sign-in in the
website view, push notifications.
