## 1. Core

- [x] 1.1 `AutoApplyPanel` in HireLoopCore with `AutoApplySource` and `APIAutoApplySource`
- [x] 1.2 Tests: save over the server's current settings, failed save flips back, flip at once, read before or during a save dropped, second tap and two taps at once send one save, newest read only, sign-out drops a save and a read, older server

## 2. App

- [x] 2.1 `AppModel` uses the panel; sign-out calls `clear()`
- [x] 2.2 Stand-in counts saves; the switch UI test checks one save per tap

## 3. Docs

- [x] 3.1 `ios/CLAUDE.md`, session note
