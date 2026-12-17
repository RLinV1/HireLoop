## Why

A live Lever form has two reference blocks with no heading. The extension filled them with the applicant's own name, email, phone, employer and title, as if the applicant were their own reference. Forms that repeat a job or school block had the same fault: the first job was listed twice. A question about a degree's final grade was also read as whether the degree was earned.

## What Changes

- A block about a reference or an emergency contact is left blank. It is found by its section heading (References, Reference 1, Emergency Contact) or by a Relationship box in the block. After a box for another person's name, a phone or email is theirs once the applicant has already given their own.
- When a form repeats the same job or school question, only the first gets the saved job or school. Later ones are left for the applicant, so one job is never listed twice.
- A question about a degree's final grade is no longer read as whether the degree was earned.

## Impact

- `extension/src/content/matcher.js` (a new `matchAll`), `extension/src/content/fill.js` (uses it, and says why a box is left), and `extension/test/live-questions.test.js`.
- `extension/README.md`: the line that says what is never filled.
- No server change.
