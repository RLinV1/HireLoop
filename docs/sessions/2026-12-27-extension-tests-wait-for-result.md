# Extension tests wait for the result, not a fixed time (2026-12-27)

- **Why:** "the shortcut opens the panel on the page and fills" failed on
  `main` (2d95dead) after its fixed 20 ms wait. It passed on every pull
  request around it. The failed run held back the landing page deploy.
- **Reproduced:** slowing the stand-in Chrome's `executeScript` and
  `setOptions` by 40 ms failed six tests in `security.test.js`. With `until`,
  all 58 pass at that delay.
- **Left:** other test files still use fixed waits (`answers`, `apply-link`,
  `cover-letter`, `queue`). None has failed on CI.
