## Why

Raymond: "keep working on iterating and fixing stuff", "audit and test throughly". An audit of the iOS app on top of the four tabs found rough edges on the Swipe tab and the Auto Apply tab:

- A swipe that couldn't reach the server took away Undo for the swipe before it, though the server never changed.
- When the deck failed to load (no experience yet, server down), the reason showed in a toast for four seconds, then the empty deck said only "No matches loaded."
- Coming back to the app hours later showed the same empty deck until the user pressed Check again.
- A statistics or settings read that ended after sign-out, or after a newer read, could show the old numbers.
- VoiceOver read the match lines as "check mark Python", did not say the toast's sentence, and the largest text sizes pushed the card's title and facts past the card's bottom.

## What Changes

- Undo stays on the last swipe the server took when a later swipe fails, and is off while a swipe is being written.
- The empty deck keeps the reason the last load failed.
- Back in front, an empty deck looks for new matches, and the Auto Apply tab reads its numbers again.
- Only the newest read of the statistics and of Auto Apply's switches is shown; sign-out drops the rest.
- VoiceOver reads "Matches: Python" and "Missing: 5 years of Go", and says the toast's sentence. The title and facts scroll with the highlights, and the round buttons' symbols stop growing before they overflow.

Pull request: `fix(ios): Undo, empty deck, coming back, stale answers, VoiceOver and large text`.

## Impact

- `ios/HireLoopCore` (SwipeDeck, JobFormat, new Latest) with tests; `ios/HireLoop` (AppModel, HireLoopApp, SwipeView); UI tests and the stand-in server's `POST /__post_job`; `ios/CLAUDE.md`.
- The Android app has the same Undo and empty-deck behavior; it is left for its own change.
