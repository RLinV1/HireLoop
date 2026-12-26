# Terms boxes are always ticked

## What changed
- A fill ticks terms, privacy and data-processing boxes on every form,
  including Create Account and Sign In. The panel says when it did.
- The Tick Terms Boxes switch is gone from the website, Android and iOS. The
  API answers `tick_terms: true`; the column stays.

## Decisions and why
- The user decided this on 2026-12-25 ("make sure to fix the tick term boxes
  to always be ticked"). It reverses the earlier rule that account pages keep
  the box for the person.
- Facts about the person, opt-ins and "keep me signed in" are never ticked.
- A box the person unticked stays unticked on that page.
- A bare "I agree" is ticked only when the words near it are about terms or
  privacy.

## Left to do
- Android and iOS were edited but not built here. CI builds them.
- The browser harness expectations changed and were not run here.

## Pick up
`extension/src/content/fill.js` (the `consent` key) and `submit.js`
(`termsBox`).
