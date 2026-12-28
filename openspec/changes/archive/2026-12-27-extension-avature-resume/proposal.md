# The resume shows up on IBM's application (Avature)

## Why

On IBM's "Choose an option to apply" step, Fill put the resume in a file box the page keeps hidden until From Device is clicked. Nothing showed, there was no Continue button, and Fill again said the box "already had a value". The panel also named the job "IBM", from a hidden heading.

## What Changes

- After the resume goes in, the extension opens the hidden From Device step, without opening the file window. The applicant presses Continue.
- A heading that is only the company's name is no longer the job's title.

## Impact

- `extension/src/content/fill.js`, `extension/src/content/job.js`
