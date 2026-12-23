# 2026-12-22: Android, swipes in order and the newest statistics

Branch `fix/android-swipes-in-order`, stacked on `fix/android-home-address-and-sign-out-cache`. Round 5.

## What changed

- `SwipeDeck`: a `writes` mutex sends one server write at a time, in swipe order. Undo takes it too, so it waits for every earlier swipe and takes back the last one. The card still leaves the deck at once.
- `AppViewModel.refreshStats`: a newer read cancels the one in flight; Sign out cancels it.

## Security pass

No new input, storage or network path. A write held behind a slow one waits at most the client's read timeout. Nothing found.

## Tests

- `core`: `SwipeDeckTest.fastSwipesReachTheServerInOrderAndUndoTakesBackTheLast` (a held server answer).
- Emulator: `SwipeTest.twoFastSwipesBothReachTheServerAndUndoTakesBackTheSecond`.
