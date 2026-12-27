# The website tour and its 80% floor (2026-12-26)

- **What:** `website-tour.yml` runs the built website against the Compose
  stack in Chromium and fails under 80% of its lines. 195 tests, 80.73% on
  2026-12-26. How it works and what the number leaves out: `docs/ci.md`,
  "The website tour".
- **Website bugs it found, fixed in their own pull requests:** a swipe card
  did not move when grabbed by its company logo (#411), and setup's links page
  kept the heading "Where do you live?" (#422).
- **Numbers that were wrong on the way:** early counts included library and
  generated files, so they were too high. Later ones lost Chrome's counts at
  each page load, so they were too low. Only `src/` files count now, and the
  counts are saved before every load.
- **Seen once, not explained:** the uploaded resume page at phone size threw
  React error 419 and passed on the retry. The server logged nothing. A page
  reloaded while it still streamed is the likely cause, not a proven one.
- **Left:** the margin over the floor is under one point. Google and LinkedIn
  sign-in, Gmail, saved AI keys and the local model download are not covered.
