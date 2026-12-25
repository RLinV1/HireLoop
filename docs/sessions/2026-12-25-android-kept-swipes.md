# 2026-12-25: Android keeps unsent swipes and Undo, drops overtaken Auto Apply reads (#287, #306, #294)

## Problem

- The Android deck kept the swipes on their way to the server and its last
  Undo only in memory. A system kill in the background (or Back closing the
  app while a swipe waited its turn) lost the unsent swipe, so its card came
  back, and lost Undo (#287, Android half).
- `AutoApplyPanel` dropped a read that overlapped a save but not a read a
  newer read overtook, which iOS's panel does (#306).
- The emulator tests covered an unreachable server only at launch (#294).

## What changed

- `android/core/SavedSwipes.kt`: `SavedDeck` (owner, unsent swipes oldest
  first, the Undo swipe) as JSON in a `DeckStore`. The owner is the server
  address and applicant id; a saved deck of another owner, or one that
  can't be read, is dropped. `retire()` clears it and stops later saves.
- `SwipeDeck` takes `saved`. It saves at each swipe, each landing and each
  Undo. Its first `load()` restores Undo, marks the unsent jobs as seen,
  sends them under the `writes` mutex in order, then deals. A swipe
  cancelled before its write ended stays saved.
- The app keeps the saved deck in `EncryptedSessionStore.deck` (key `deck`,
  same encrypted file as the tokens, out of backups). `AppViewModel.leave()`
  retires and clears it.
- `AutoApplyPanel` numbers its reads; only the newest one's answer or error
  shows, and `clear()` drops a read on its way.
- Emulator tests (`SwipeKeptTest`, `Relay`): the app signs in through a
  local relay to the test server; the test stops it mid-session, a swipe
  comes back on top with the sentence and Undo stays, then the relay comes
  back and Undo works. Undo survives closing and relaunching the app. A
  saved unsent right swipe is sent at launch and its job isn't dealt.

## Decisions

- Saved with the tokens (encrypted), not in the plain settings file: which
  jobs someone swiped is theirs.
- Sign-out clears the saved swipes, including on a session the server
  ended: they belong to that session.
- No cap on the saved list: only swipes in flight are in it.

## Checks

`./gradlew :core:test -Phireloop.coreOnly=true --max-workers=1 --offline`:
all core tests pass (9 new in `SavedSwipesTest`, 4 new in
`AutoApplyPanelTest`). The app and emulator tests build only in CI.
OpenSpec archive and strict validate pass.

## Left

- iOS's half of #287 is another change.
- A real phone: a true background kill by the system (the tests write the
  saved deck as a killed app leaves it).
