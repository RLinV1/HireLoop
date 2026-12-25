## Why

Two gaps in the Android swipe deck, found in the Dec 24 audit round (issues #288 and #290). An empty deck stayed empty when the app came back from the background, even hours later, until the user pressed Check again, and the Auto Apply tab kept the numbers from before. The iOS app (#277) already reloads both. A load that failed said why only in a snackbar, so the empty deck under it gave no reason once the snackbar went. And a refill that read the server while swipes were still on their way could see a page of only cards already shown and mark the deck "seen every match" while the server had more; a second refill asked for while the first was dealing did the same.

## What Changes

- Back in front, an empty deck with nothing coming loads again, and the Auto Apply tab, when it is the one showing, reads its statistics and switches again. Cards still on the deck stay.
- The empty deck keeps the reason the last load failed until a load works.
- A refill that read the server while a swipe was on its way never marks the deck done; the swipe's landing refills again. A refill asked for while another was filling the deck reads nothing once the deck is full. The empty deck shows the spinner while swipes are on their way.

Pull request: `fix(android): reload when back in front, keep why a load failed, refill after late swipes`.

## Impact

- `android/core` (`SwipeDeck`, `DeckState`), `android/app/.../ui/SwipeScreen.kt`, `ui/HireLoopApp.kt`, `AppViewModel`, core tests, `android/CLAUDE.md`.
