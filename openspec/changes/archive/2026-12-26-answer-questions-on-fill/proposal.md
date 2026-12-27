## Why

Fill left every written question for a press each. Raymond asked for Fill to
draft them all, on by default (2026-12-26).

## What Changes

- A setting, "Answer Written Questions Automatically", on by default: Fill
  drafts every empty written question.
- With Claude as the writer, one request holds all the form's questions.
- Submit for me never submits a form with an answer HireLoop AI wrote.

This reverses "nothing is drafted until the press", which stays when the
setting is off.

## Capabilities

### Modified Capabilities

- `extension-autofill`: drafting on fill, and what may be submitted.

## Impact

`extension/` only. The API already takes several questions in one request.
