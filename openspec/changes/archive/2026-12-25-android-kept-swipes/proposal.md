## Why

The Android deck kept its swipes on their way and its last Undo only in memory, so a system kill in the background lost an unsent swipe (the card came back) and Undo (#287). The Android Auto Apply tab let an older settings read land after a newer one, which iOS's panel already drops (#306). The emulator tests covered a server that can't be reached only at launch (#294).

## What Changes

- `core/SavedSwipes.kt`: the unsent swipes and the last Undo, saved as they change in the encrypted session store, for one server and applicant. The deck's first load sends the unsent ones again, in order, before it deals, and offers that Undo. Sign-out clears them.
- `core/AutoApplyPanel.kt`: a read that a newer read overtook is dropped, as on iOS.
- Emulator tests: a server that goes away after sign-in (through a relay the test stops), Undo after the app closes, and a swipe a killed app never sent.

## Impact

- `android/core/` (SavedSwipes, SwipeDeck, AutoApplyPanel and their tests), `android/app/` (Storage, AppViewModel, androidTest), `android/CLAUDE.md`.
