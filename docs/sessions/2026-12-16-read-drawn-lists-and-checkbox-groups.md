# 2026-12-16: the scan reads drawn lists and checkbox groups

Branch `fix/read-drawn-lists-and-groups`.

## What changed

All in `extension/src/content/scan.js`, with a new `extension/test/scan.test.js`.

- A drop-down drawn as a plain box (`role="combobox"` on a `div`, with no
  input, select, text box or editable text inside) is read as a list, like a
  button with `aria-haspopup="listbox"`. A combobox that holds an input is
  still a text field.
- A `fieldset` or `role="group"` that holds two or more checkboxes and
  nothing else is one question, named by the group, even when each box has a
  different name. When the names differ, the field drops its own name and
  automation id, so the matcher goes by the question.
- A list or box whose only name is "Select", "Search" or "Choose" (also
  "Select one", "Choose an option", and the dots) is named by the question
  above it, up to ten levels up. Its old name stays when none is found. A
  real name like "Search jobs" is untouched.
- Month, day and year boxes (`aria-label` month, day, year) that sit
  together, exactly three in one container up to six levels up, carry the
  question above them in `asks`.

## Decisions

- Read these shapes in the scan, not the matcher, so every later step sees
  one clean question.
- Three boxes exactly: a container with more than three is not a date.

## Left

- On this branch alone nothing reads `asks`. The matcher change in
  `fix/wrong-work-answers` uses it to fill a date in three boxes.
- The shapes and wordings came from real postings. Other ways of drawing a
  list are not read.

## Pick up

`npm test` and `npm run lint` in `extension/`. The four new tests are in
`extension/test/scan.test.js`.
