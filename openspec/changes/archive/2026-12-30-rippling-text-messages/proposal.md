# Answer Rippling's text message question

## Why

A person who saved No under Text Messages on My Profile still found Rippling's required question about text messages empty after a fill. Rippling hides the real radio inputs (`display: none`) and gives them no label. The words people see are on a drawn `role="radio"` element around each one, so HireLoop took the whole question for a hidden one and skipped it.

## What Changes

- A hidden radio input inside a visible `role="radio"` element is read as a question, with that element's words as its answer.

## Impact

`extension/src/content/scan.js`. Any other form that draws its radio buttons this way is read too.
