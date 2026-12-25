## Why

The website's experimental Swipe deck refills itself when fewer than three cards are left. A refill read while swipes were still saving gets those jobs back from the server (they are not skipped or queued until their writes land), so after quick swipes it could find only cards already shown and say "You've Seen Every Match" while the server had more, and it never read again. A refill that failed to reach the server said the same. Android fixed the first in #297.

## What Changes

- A refill that finds nothing new marks the deck done only when no swipe was saving during the read. Otherwise the deck shows "Finding Matches" and reads again once the swipes land.
- A failed refill says "Your Matches Aren't Loading" with Try Again, never "You've Seen Every Match".

## Impact

`frontend/src/app/(seeker)/auto-apply/swipe/swipe-deck.tsx`, `refill.ts` (new, with tests). No API change.
