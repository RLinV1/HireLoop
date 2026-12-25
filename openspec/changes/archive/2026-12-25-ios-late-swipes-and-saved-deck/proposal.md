## Why

Issue #300: the iOS deck marked "seen every match" when a refill read the server while swipes were still on their way (the server still lists a job until its write lands), and when a refill asked for during another one read again after the deck had filled. The Android app fixed both in #297.

Issue #287 (the iOS half): the deck, the last undoable swipe and any swipe still on its way to a slow server lived only in memory. When iOS killed the app in the background, an unsent swipe was lost (its card came back) and Undo was gone.

## What Changes

- The deck counts swipes started and landed. A refill that read the server while one was on its way never marks the deck done; the swipe's landing refills again. A refill asked for once the deck is full again reads nothing. The empty deck shows the spinner while swipes are on their way.
- The deck hands the app its unsent swipes and its Undo at each change. The app saves them with the account they belong to and gives them to the next sign-in's deck, which sends the unsent swipes, in order, before its first deal, and offers Undo at once. Sign-out drops them.

Pull request: `fix(ios): refill after late swipes and keep unsent swipes and Undo across a kill`.

## Impact

- `ios/HireLoopCore` (`SwipeDeck`, `SavedDeck`, `JobCard` encodes), `ios/HireLoop` (AppModel, Settings, SwipeView), ios/CLAUDE.md.
