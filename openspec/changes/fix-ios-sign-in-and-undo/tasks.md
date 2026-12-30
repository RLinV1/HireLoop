## 1. Fixes

- [x] 1.1 Check the address on each `webView.url` change (KVO) in `WebHolder`, not only at `didFinish`
- [x] 1.2 Keep the earlier Undo when a swipe changed nothing (`SwipeDeck.send`)
- [x] 1.3 Drop a late `/autofill/config` answer in `AppModel.findWebAddress`
- [x] 1.4 Decode `AutoApplySettings` with defaults for missing keys
- [x] 1.5 Move the saved deck from UserDefaults to the Keychain, migrating once

## 2. Tests and docs

- [x] 2.1 Core tests: Undo kept after a swipe that changed nothing; settings with missing keys
- [x] 2.2 Update `ios/CLAUDE.md` and add a session note
