## Why

On a real Workday My Experience page (2026-12-17) the applicant had two saved jobs, but Workday already showed one filled Work Experience panel (a saved draft). Fill added nothing, and left Field of Study empty in a filled Education panel. After the applicant pressed Add Another themself, Fill also wrote a copy of the first job into the new panel, with dates that Workday called invalid.

## What Changes

- Each filled Workday panel is matched to a saved entry: work experience by company and job title, education by school, websites by address. Case, punctuation and endings such as Inc or Corp do not matter.
- In a matched panel only empty boxes are filled. A value already there is never changed, and "I currently work here" is not ticked when the panel has an end date.
- Every saved entry with no panel gets one: an empty panel already on the page first, then the Add button.
- A filled panel that matches no saved entry is left alone, nothing is added to that section, and one "needs" result asks the applicant to check for missing entries.
- The general fill never writes inside a repeatable panel (found by id), so a panel added or redrawn during the fill is safe.

## Impact

- `extension/src/content/workday.js` (`fillSection` and the panel helpers), `extension/src/content/main.js` (the general fill's filter).
- Tests in `extension/test/workday.test.js`, a hook in `extension/test/fixtures/workday-apply.html`, `extension/README.md`.
- No server change.
