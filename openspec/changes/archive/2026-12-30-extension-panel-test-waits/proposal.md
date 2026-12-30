## Why

The on-page panel browser test had three spots that can still fail on a slow or different CI runner: a 5 s wait for the extension's own tab, a click at a fixed point that a classic scrollbar would shift off the icon, and a single read of the panel's main button right after it reopens.

## What Changes

- Wait up to 15 s for the extension's own tab.
- Click the folded icon 22 px in from the page's measured right edge.
- Read the main button until it says Fill again after reopening.

## Impact

`extension/test/browser/run.mjs` only. No product change.
