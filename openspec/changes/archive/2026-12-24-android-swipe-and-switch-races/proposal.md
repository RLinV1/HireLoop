## Why

An audit of the Android app's Swipe and Auto Apply tabs found races that a fast thumb, a slow server or no signal could hit: a card that a fast failure put back could stay off screen where it flew out to; a button press as a dragged card left could turn its swipe the other way; a new Date Posted or filter choice dealt the deck before a swipe on its way had landed, so the swiped job could come straight back; a swipe that failed took away Undo for the swipe before it; and on the Auto Apply tab a read that started before a save could land after it and flip the switch back. TalkBack users had no way to swipe a card.

## What Changes

- A card leaves once, whichever of a drag, a button or TalkBack asked first, and a card put back on top is drawn in the middle.
- TalkBack actions on the top card: Add to the auto-apply queue, Skip this job. The card under it and the company's letter are hidden from TalkBack; each "Why it matches" line reads as "Meets: ..." or "Doesn't meet: ...".
- A new deck waits for the swipes still on their way to the server.
- A swipe that changes nothing at the server keeps Undo for the swipe before it.
- The Auto Apply switches' state moves to `core/AutoApplyPanel.kt`: one save at a time, and a read that overlapped a save is dropped.

Pull request: `fix(android): races on the Swipe and Auto Apply tabs`.

## Impact

- `android/core` (`SwipeDeck`, new `AutoApplyPanel`), `android/app/.../ui/SwipeScreen.kt`, `AppViewModel`, core tests, emulator tests, `android/CLAUDE.md`.
