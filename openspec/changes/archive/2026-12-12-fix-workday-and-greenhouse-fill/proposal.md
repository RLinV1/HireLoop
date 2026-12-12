## Why

On Adobe's live Workday (2026-12-12), typing "LinkedIn" in How Did You Hear About Us? leaves the categories on screen, and Enter lists "LinkedIn" twice (under Job Board and Social Media). The extension read the stale category list right after Enter, and it treated two options with the same words as a tie, so a saved answer was never picked. On Greenhouse, the education block's "End date month" and "End date year" were left empty: a date split into parts was never filled, and live Greenhouse (ID.me, 2026-12-12) asks the year in a number box.

## What Changes

- Options that say exactly the same thing are one answer: the first is picked. Different options that both match are still a tie and left for the applicant.
- After Enter in a Workday prompt, the extension waits for the search results to replace the list on screen before choosing.
- A field records the heading of the form section it sits in. "End date month" and "End date year" under an Education heading fill from the graduation date: the year in a list or a box, the month only in a list. The same words under any other heading (a past job) are left alone.
- The React Greenhouse copy now runs in jsdom in `npm test`.

## Impact

- `extension/src/content/options.js`, `workday.js`, `scan.js`, `matcher.js`, `profile.js`, `main.js`, `fill.js`.
- Tests: `options.test.js`, `matcher.test.js`, `workday.test.js`, new `greenhouse-react.test.js`; fixtures `workday-apply.html`, `ats-greenhouse.jsx`.
