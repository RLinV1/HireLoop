# iOS: website sign-in, Undo and saved-swipe fixes

An audit of `ios/` against `android/` found five gaps, all fixed:

- `WebHolder` checked for `/login` only at `didFinish`, which the website's own router never fires. It now also watches `webView.url` (KVO), as Android's `doUpdateVisitedHistory`, so the tab gets the app's session instead of the website's login page (where Google sign-in is refused).
- A swipe that changed nothing ("already in your queue") cleared the earlier Undo. `SwipeDeck.send` now updates `lastWritten` only when the stage changed, as Android.
- `AppModel.findWebAddress` wrote a late `/autofill/config` answer after sign-out or a switch of server. It now checks `api === client`, that no address was typed meanwhile, and that the server is the same.
- `AutoApplySettings` failed to decode when a key was missing. It uses `decodeIfPresent` with Android's and the website's defaults.
- The saved deck (unsent swipes, applicant id, server) was in UserDefaults, which goes into backups. It is now a Keychain item beside the session (`KeychainDeckStore`, ThisDeviceOnly, not synchronizable). An old UserDefaults value moves on first read; the first launch after an install drops a Keychain one left by an earlier install.

**Tests:** two new core tests (`testASwipeThatChangedNothingKeepsTheEarlierUndo`, `testAutoApplySettingsTakeTheDefaultsForMissingKeys`); the core suite passes in `swift:6.0-noble`. The app-target changes compile and run only in CI (`ios.yml`).

**Left:** no UI test for the router-driven `/login` hand-off (the stand-in website has no login page); it needs a real phone or a fake `/login` route in `e2e/fake_server.py`.
