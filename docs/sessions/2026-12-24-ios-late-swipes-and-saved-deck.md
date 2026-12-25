# 2026-12-24: iOS refill after late swipes, unsent swipes and Undo outlive a kill (#300, #287)

Raymond's swarm round ("keep working on iterating and fixing stuff", "audit and test throughly"). Issue #300 and the iOS half of #287; another helper does Android's half of #287.

## What changed

- `SwipeDeck` counts swipes started and landed (as Android's since #297). A refill that read the server while a swipe was on its way no longer sets `exhausted` (the server still lists the job until its write lands); the swipe's landing refills again. A refill asked for once the deck is full again (two swipes landed close together) reads nothing, so it can't see only the cards just dealt and call the deck done.
- `DeckState.writing`: swipes on their way. `needsReload` is false while it is above 0 (coming back to the front no longer reloads under a slow write), and the empty deck shows the spinner.
- `SavedDeck` (HireLoopCore): the unsent swipes, in swipe order, and the last undoable swipe. `SwipeDeck.onSave` hands it to the app at each change; `AppModel` saves it in the settings (`savedDeck`) tied to the server and applicant (`SavedDeck.owner`), and gives it to the next sign-in's deck. That deck offers Undo at once and sends the unsent swipes in one turn of the write lock before its first deal (`load()` or `restart()`, whichever runs first, once). A job saved there is never dealt again. Sign-out drops it; at most 100 unsent swipes are kept.
- `JobCard` and `Highlight` encode with the server's keys, so a saved card reads back whole. `Swipe` is a `String` enum. `queuedCount` never goes below 0 (Undo of a swipe from before the launch).

## Decisions

- Saved in `UserDefaults`, not the Keychain: postings and directions only, no token. Owner-keyed so a different account or server never replays them.
- Sending a saved swipe again is safe when the server already took it before the kill: queue and pass answer the stage they set.
- A saved swipe that still can't reach the server puts its card back on top with the reason, as a live swipe does, and leaves the saved list (the card is on the deck to swipe again).

## Checked

HireLoopCore's 96 tests in `swift:6.0-noble` (11 new in `SwipeDeckLateAndSavedTests.swift`). A mutation check (drop the `sure` flag, the full-deck guard and the replay) fails 6 of them. The app target and the UI tests run on CI only.

## Open

- A real kill on a phone (background, then swiped away or killed by iOS) is not checked; the core tests stand in with a second deck given the first one's `saved`.
- A swipe the user changed on the website between the kill and the relaunch is sent again as it was made.
