## Why

A small local model wrote facts into a cover letter that the resume does not
hold: "five thousand weekly users" for 50, pipeline work and a mentor that
never happened, and a promise to be in the office three days a week. The app
has a plain-code truth check, but local letters and contact notes never used
it, and it did not read numbers written as words.

## What Changes

- For letters and notes, the truth check reads numbers written as words or
  with K, M, B and compares them by value.
- A local letter with unsupported claims is asked for once more, naming them.
- A local letter and a drafted contact note show the claims still in them.
- The letter and note prompts forbid promises about availability, office days,
  start dates and work authorization, and calling the applicant a graduate.

## Capabilities

### New Capabilities

- `cover-letters`: what HireLoop checks in a letter its local model writes.

### Modified Capabilities

- `job-connections`: a drafted note names its unsupported claims.

## Impact

`backend/app/auto_apply/truth.py`, the letter writer, the connections note
route, two response shapes (a new `claims` list) and two screens. No
migration. One more model call at most for a local letter.
