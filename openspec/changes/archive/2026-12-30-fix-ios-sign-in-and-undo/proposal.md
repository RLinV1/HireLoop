# Fix iOS website sign-in, Undo and saved-swipe bugs

## Why

An audit of the iOS app against the Android app found five gaps:

- A website tab moved to `/login` by the website's own router (no new page load) was never handed the app's session, so the user landed on the website's login page, where Google sign-in is refused in web views. Android catches the move in `doUpdateVisitedHistory`.
- A swipe that changed nothing ("already in your queue") threw away the earlier swipe's Undo. Android keeps it.
- The website address read from `/autofill/config` was written even when the answer came back after sign-out or a switch of server.
- `AutoApplySettings` failed to read when the server left a key out. Android and the website fall back to the defaults.
- Unsent swipes, the applicant id and the server were kept in UserDefaults, which goes into backups unencrypted. Android encrypts them beside its tokens.

## What Changes

- `WebHolder` watches `webView.url` with KVO and runs the `/login` check on every change, as well as at `didFinish`.
- `SwipeDeck` updates its Undo only when a swipe changed the stage.
- `AppModel.findWebAddress` drops an answer when the client is no longer current, the user typed an address meanwhile, or the server changed.
- `AutoApplySettings` decodes each key with `decodeIfPresent` and the same defaults as Android and the website (Submit for me on, Tick terms on, Swipe off).
- The saved deck moves to the Keychain (`KeychainDeckStore`, ThisDeviceOnly, not synchronizable). An existing UserDefaults value is moved once on first read; the first launch after an install drops it.

## Impact

- `ios/HireLoop/WebHolder.swift`, `ios/HireLoop/AppModel.swift`, `ios/HireLoop/Storage.swift`.
- `ios/HireLoopCore/Sources/HireLoopCore/SwipeDeck.swift`, `Models.swift`, with tests.
- No API change; Android, website and desktop need nothing.
