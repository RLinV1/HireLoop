# Small accessibility gaps after the page audit

## What changed

- Swipe moves focus to the deck after a swipe from inside the card, and announces the next job.
- `TabRow` watches its size, so a tab that grows when the font loads is still brought into view.
- The connect page announces "Connected" and "Copied."
- The match label in the sign-up illustration is ink: green on white was 3.8:1.

## What was measured

- Every text token on every tinted ground, both themes, from `tokens.css` and `theme-dark.css`: all hold 4.5:1. `ink-faint` and `ink-subtle` are lower by design and draw only marks and icons.
- Every text and ground pair named in one class string in the app's `.tsx` files.
- Not measured: text over images, and signed-in pages drawn with real data.

## What is left

- At 375x667 the last facts on a Swipe card still need a scroll.
