## Why

The side panel's Restart HireLoop screen had no padding, so its words and button touched the panel's edges. It was missing from the CSS rule every other screen uses.

## What Changes

- The restart screen takes the same 16px padding and width as the other screens.
- A test checks the padding of every screen.

## Impact

`extension/src/popup/popup.css` only.
