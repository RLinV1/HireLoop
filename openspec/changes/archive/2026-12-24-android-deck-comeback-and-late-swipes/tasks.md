## 1. Core

- [x] 1.1 `DeckState.loadError`, kept until a load works; `DeckState.writing` and `needsReload`
- [x] 1.2 `SwipeDeck`: a refill that read while swipes were on their way doesn't mark the deck done; a refill no longer needed reads nothing

## 2. App

- [x] 2.1 `AppViewModel.cameBack`, called on the activity's start after a stop
- [x] 2.2 The empty deck says why a load failed; spinner while swipes are on their way

## 3. Tests and docs

- [x] 3.1 Core tests for each case
- [x] 3.2 CLAUDE.md, session note
