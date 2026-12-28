## Why

Dark mode is hard to see. Its words pass 4.5:1, but a card is only 1.08:1 against the page and a row 1.08:1 against its card, so every page reads as one flat sheet with dim grey words on it.

## What Changes

- The dark palette's words are brighter: headings, body copy, secondary lines and coloured words.
- The page is darker and cards, rows, hovers and edges are lighter, so each can be told from what is behind it.
- Tests hold floors for both, which nothing measured before.
- The Android, iPhone and desktop apps and the Chrome extension take the same values.

## Capabilities

### Modified Capabilities

- `website-theme`: adds how far dark words and surfaces stand from what is behind them.

## Impact

Colour values only: `theme-dark.css`, `landing.css`, one new token (`--text-color-advanced`) and the copies in the apps and the extension. The light theme does not change.
