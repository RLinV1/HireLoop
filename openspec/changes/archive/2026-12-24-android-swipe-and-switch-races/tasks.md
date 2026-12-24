## 1. Core

- [x] 1.1 `SwipeDeck`: restart waits for writes; Undo kept under the writes lock; a count of cards put back
- [x] 1.2 `AutoApplyPanel`: one save at a time, stale reads dropped, cleared on sign-out

## 2. App

- [x] 2.1 Swipe screen: one fly-out per card, a press names its card, a card put back drawn afresh
- [x] 2.2 TalkBack actions and labels on the card

## 3. Tests and docs

- [x] 3.1 Core tests for each race, emulator tests for TalkBack's actions and the Auto Apply switch
- [x] 3.2 CLAUDE.md, session note
