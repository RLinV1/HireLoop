# 2026-12-30: steadier on-page panel browser test

What changed: in `extension/test/browser/run.mjs`, the on-page panel test waits 15 s (was 5 s) for the extension's own tab, clicks the folded icon at the page's measured right edge minus 22 px (was a fixed 1178 px), and reads the main button with `until` after reopening (was one read).

Decisions: the 0x0 window race from Dec 23 stays fixed by its size wait; these are the remaining single reads and fixed numbers in that test. No local Chromium here, so CI's Extension job is the check.

Left: nothing.
