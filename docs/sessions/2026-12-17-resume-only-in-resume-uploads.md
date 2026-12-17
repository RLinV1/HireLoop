# 2026-12-17: Resume only in resume uploads

Branch `fix/resume-only-in-resume-uploads`.

## What changed

- Bug (live Workday, Arkansas Blue Cross): the resume was attached to an
  upload asking for a transcript. Workday's drop zone is labelled "Select
  files"; the question is text beside it. `match` in `matcher.js` guessed
  "resume" for any file input whose label and ids named no other document.
- `scan.js` now records `near`, the text around a file upload (up to the box
  that holds only that upload). `matcher.js` guesses the resume only when
  `near` or the heading names a resume or CV, or when the upload names
  nothing. `fill.js` reports any other upload as "needs", with the question.
- An upload that names another document or a non-resume question is never
  filled, on Workday or any other form.

## Decisions

- A bare upload (label "Attach", no other text) still gets the resume: an
  existing matcher test requires it.
- Optional uploads for other documents now show as "needs" (red) instead of
  "unmatched".

## Tests

`extension/test/resume-only.test.js` (four tests).

## How to pick up

The main agent runs `test:browser`, `test:queue` and `test:e2e`.
