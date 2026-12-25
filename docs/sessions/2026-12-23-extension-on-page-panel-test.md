# 2026-12-23: extension, the on-page panel test's flake

Branch `test/extension-on-page-panel-size`.

## Found

- `test:browser`'s "set to open on top of the page" check failed once on a
  PR (Dec 22) with the panel's size [0, 0], then passed on rerun. The test
  waited for the panel's host element (`elementFromPoint`), then read the
  frame's `innerWidth`/`innerHeight` once. Before the frame is attached,
  `size()` returns [0, 0]; before it is laid out, the frame reports 0 too.

## What changed

- The check now waits (`until`, 15 s) for the size to be 380 by 800, then
  asserts it, and waits for the frame before `waitForSelector` after the
  icon reopens the panel.
- `extension/README.md`: browser checks wait for what appears later.

## Left

- Chromium can't be downloaded in this cloud container, so the change was
  checked by CI only. If the check still fails, the frame really is the
  wrong size, which is the bug the check is for.
