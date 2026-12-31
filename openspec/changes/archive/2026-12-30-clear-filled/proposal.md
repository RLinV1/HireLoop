## Why

There was no undo when a fill went wrong, for example on the wrong form or with the wrong resume.

## What Changes

- Clear What HireLoop Filled, under the filled fields in the review, blanks each field the fill set that the person hasn't changed since, and unticks the boxes it ticked. Answers HireLoop AI wrote go too, unless the person edited them.
- Fields a page can't blank (radio choices, some sites' lists and uploads) stay, and the panel names them.
- In an Auto Apply tab, Clear also takes back the form's Ready state, so it is not submitted.

## Impact

The extension only. Clear presses nothing that sends a form or moves it on: its clicks go through the same guard as the fill's.
