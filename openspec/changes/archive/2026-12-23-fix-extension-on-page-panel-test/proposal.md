## Why

The extension's browser test "set to open on top of the page" failed once
in CI with the on-page panel's size read as [0, 0] and passed on a rerun.
It waits for the panel's host element to be on the page, then reads the
frame's size straight away; the frame can still be missing or not yet laid
out at that moment.

## What Changes

- `extension/test/browser/run.mjs` waits for the frame's size to be 380 by
  800 before asserting it, and waits for the frame before using it after the
  icon reopens the panel.
- `extension/README.md` notes that browser checks wait for what appears a
  moment later instead of reading it once.

## Impact

- Test and docs only; the extension is unchanged.
