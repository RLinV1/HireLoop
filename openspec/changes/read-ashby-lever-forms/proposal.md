## Why

On real Ashby forms the extension missed required questions: Ashby marks them
with a generated CSS class, not with a star or the `required` attribute, so the
review said nothing needed the applicant. Ashby's Yes/No buttons also carry a
hidden checkbox, which the extension read as a second question. On Lever, a
company whose name has a legal or business suffix ("Palantir Technologies") was
taken for the job title.

## What Changes

- A question whose own label has a `required` class counts as required. A class
  on the form, or on a neighbouring question, does not.
- A Yes/No button group with a hidden checkbox is one question.
- The job title skips the company's fuller name, and Lever's own heading is read.

## Impact

- `extension/src/content/scan.js`, `job.js`, `main.js`
