## Why

On a live Workday application, the extension attached the applicant's resume
to an upload that asked for a transcript. Workday's drop zone is labelled
only "Select files"; the question sits in text beside it, so the matcher
guessed "resume" for it.

## What Changes

- The scan records the text around each file upload.
- An upload gets the resume only when its label, that text or the heading
  above it names a resume or CV, or when it names nothing at all.
- Any other upload is left empty and reported as needing the applicant, with
  the question.

## Impact

- `extension/src/content/scan.js`, `matcher.js` and `fill.js`.
- Tests in `extension/test/resume-only.test.js`.
