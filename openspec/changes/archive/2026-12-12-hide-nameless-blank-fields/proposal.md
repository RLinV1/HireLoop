## Why

On a live Workday Sign In page the review panel listed "Optional fields left blank (1): Unlabelled field". The field had no label, name or known meaning, so the row told the applicant nothing and looked like a problem.

## What Changes

- The review panel leaves out an optional field left blank when it has no label, aria label, placeholder, name or known meaning.
- Named optional blank fields are still listed as before.

## Impact

- `extension/src/content/panel.js`, `extension/test/panel.test.js`.
