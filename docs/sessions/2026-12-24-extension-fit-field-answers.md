# 2026-12-24: extension answers that fit their box

## What changed

- `extension/src/content/options.js`: `textFor` now passes the text through
  `fitBox`. A Middle Initial box (or a middle name box with maxlength 1 or 2)
  gets one capital letter. A box with a maxlength gets the fact, or a shorter
  form of it (phone digits, a US phone without the leading 1, a link without
  `https://` or `www.`, a ZIP+4 cut to five digits), or null, which the fill
  reports as needing the applicant. A script's write is not stopped by
  maxlength, so before this the whole value went in.
- `extension/src/content/matcher.js`: a non-strict location rule for long
  questions like "What city and state do you currently reside in?" (the
  strict rule skips questions over 40 characters with a question mark). The
  `other_url` rule now comes before `portfolio_url`, so Lever's Other website
  no longer gets the portfolio a second time.
- New capability spec `extension-field-answers` (kept apart from
  `extension-autofill` so it does not collide with the open #261).

## Decisions

- Left `fill.js` alone (open PR #261 touches it), so a value that fits no
  form reads "Your saved answer doesn't fit a text box; type it yourself".
- "Where do you plan on working from?" stays a written question: it is a
  plan, not where the applicant lives.

## Left

- A clearer reason for a box too short for the fact needs a change in
  `fill.js` once #261 is merged.

## How to pick up

`node --test test/fit-box.test.js test/matcher.test.js` in `extension/`.
