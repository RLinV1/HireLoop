# 2026-12-24: Android, races on the Swipe and Auto Apply tabs

An audit round on the Android app's four tabs (Raymond: "keep working on iterating and fixing stuff", "audit and test throughly").

## Found and fixed

- A swipe that failed before the next frame (no signal fails in milliseconds) put the card back with the same key, so Compose kept its old offset: the card sat off screen, where it flew out to, with the buttons on. `DeckState.returns` counts cards put back and keys the top card.
- A button pressed while a dragged card was flying out started a second fly-out on the same card, which cancelled the drag's and swiped it the other way. `SwipeableCard`'s `leaving` takes the first ask only; drags are ignored once it is set. A press names its card, so a stale one never flings the next.
- A new Date Posted or filter choice cleared the deck and asked the server for matches while a swipe was still on its way: the job just swiped was still a match there and came back. `SwipeDeck.restart` now waits for the writes.
- A swipe that failed, or that found the job already queued, set Undo to nothing, so the swipe before it could no longer be taken back. Undo's target (`lastChange`) is kept under the writes mutex.
- Auto Apply tab: a read that started before a save (the tab opened again on a slow server, then a quick tap) landed after it and flipped the switch back to the old value. A fast double tap could send two saves. The state moved to `core/AutoApplyPanel.kt`, with core tests: one save at a time, a read that overlapped a save is dropped, sign-out drops what's on its way.
- TalkBack could not swipe. The top card has two custom actions; the card under it and the company's letter are hidden; "Why it matches" lines read as words, not symbols.

## Checked

- `./gradlew :core:test -Phireloop.coreOnly=true`: all core tests pass, the four new deck tests and seven new `AutoApplyPanelTest` tests among them. Three of the deck tests fail on the old `SwipeDeck`.
- The app and the emulator tests only build in CI (Google's Maven is blocked here). New emulator tests: TalkBack's two actions, two asks at once swiping one card, and the Tick terms boxes switch saving to the server (or the older-server sentence, while the stack runs an API without the settings route).

## Open

- The put-back race and the drag-then-press race need a real phone to see; the emulator tests cover the guards, not the timing.
