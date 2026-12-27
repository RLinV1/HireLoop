## Why

An audit of the website's pages found that colours hold in both themes, but four small gaps remain. After a swipe from inside the card, keyboard focus fell to the top of the page, and a screen reader was not told which job came next. On a 320px phone an open last tab was cut off. The page that connects an app did not announce that it worked.

## What Changes

- A swipe made from inside the card moves focus to the deck, and the next job is announced.
- A tab row brings its open tab into view again when its size changes, as when its font loads.
- "Connected" and "Copied." are announced on the page that connects an app.
- The sign-up illustration's match label uses the ink colour, as the rest of the site does.

## Impact

- `swipe-deck.tsx`, `ui/tab-row.tsx`, `app-sign-in/sign-in-form.tsx`, `hero-pipeline.tsx`.
