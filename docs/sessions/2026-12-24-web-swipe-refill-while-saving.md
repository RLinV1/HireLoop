# 2026-12-24: the website's Swipe deck no longer ends while swipes save

## What changed

- `auto-apply/swipe/refill.ts` (new): `refillFrom` reads one refill answer.
  Nothing new counts as "every match seen" only when no write was saving
  during the read; when writes were saving and have all landed by the time
  the answer comes, it asks to read again; a null answer (the API can't
  say) is a failure.
- `swipe-deck.tsx`: `serial` counts writes started and still saving, and
  bumps `landed` when one lands, which re-runs the refill effect while the
  deck is short. A failed refill shows "Your Matches Aren't Loading" with
  Try Again instead of "You've Seen Every Match".

## Why

Initial and refill pages are both 20. After 18 quick swipes the refill
started with up to 18 writes still saving; the server answered those 18 plus
the 2 cards left, all already seen, and the deck said it was done for good.
Android fixed the same in #297.

## Left

Not run in a browser against a live API (frontend tests cover pure modules
only). Worth a manual pass: turn on Swipe, throttle the network, press the
right arrow 18 times fast, and the deck should keep dealing.
