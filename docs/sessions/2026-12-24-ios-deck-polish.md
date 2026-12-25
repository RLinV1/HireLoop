# 2026-12-24: iOS deck polish (Undo, empty deck, coming back, stale answers, VoiceOver, large text)

An audit of the iOS app on top of the four tabs (PR #265), as Raymond asked ("audit and test throughly", "keep working on iterating and fixing stuff").

## What changed

- `SwipeDeck`: the last swipe the server took is kept inside the write lock (`lastWritten`). A swipe that can't reach the server no longer clears it, so Undo still takes back the swipe before. `state.undo` is nil while any swipe is being written, so Undo never takes back an older one by surprise. The card leaves and Undo clears in one state change.
- `DeckState.loadError`: the reason the last load failed, cleared when one works. The empty deck says "Couldn't load your matches." with it, after the toast is gone. `needsReload` (empty and not loading).
- `AppModel.cameBack` on `willEnterForeground`: an empty deck loads again; on the Auto Apply tab the statistics and switches are read again.
- `Latest` (HireLoopCore): numbers each statistics and Auto Apply read; only the newest one's answer is shown, and sign-out drops all of them. A save also drops reads in flight, and a save that ends after sign-out writes nothing.
- VoiceOver: "Why it matches" lines read "Matches: Python" / "Missing: 5 years of Go" (`JobFormat.highlightLabel`); the toast's sentence is announced.
- Large text: the card's title and facts scroll with the highlights; the round swipe buttons' symbols stop growing at `.xxxLarge`.
- Stand-in server: `POST /__post_job` adds a sixth posting.

## Checked

HireLoopCore's 68 tests in `swift:6.0-noble` (8 new: deck Undo after a failed swipe, Undo off while writing, load error kept, no-experience kept, needsReload, highlight labels, Latest x2). New UI tests (CI only): coming back from the background deals a new posting, VoiceOver labels on the match lines, the largest text size keeps the card's title on screen and the queue button working.

## Open

- The Android app has the same Undo-after-failed-swipe and empty-deck behavior; not changed here.
- VoiceOver and large text only checked by the UI tests on a simulator, not on a real phone.
