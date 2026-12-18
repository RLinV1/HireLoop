## Why

On a live Workday Self Identify step, the required signing "Date" next to
Name stayed empty. The helper only found Workday dates inside a group
wrapper with a label it could read.

## What Changes

- Workday date boxes are found by their field wrapper, and their label is
  read from the wrapper, the first box's label or a label in the group.
- "Current Date" counts as a signing date; "(MM/DD/YYYY)", "(required)" and
  a colon in the label are ignored.
- Birth, start, available and graduation dates still never get today.

## Impact

`extension/src/content/workday.js`, its tests, `extension/README.md`.
