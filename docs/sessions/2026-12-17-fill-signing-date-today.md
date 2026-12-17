# 2026-12-17: fill the signing date on Workday

Seen live (Arkansas Blue Cross, Workday Self Identify): the required "Date"
next to Name was left empty.

## What changed

- `loneDates` in `extension/src/content/workday.js` now finds a date by its
  field wrapper (`formField-*`) as well as `[role=group]`, reads the label
  from the wrapper, the first box's `<label>` or a label inside the group,
  and ignores "(MM/DD/YYYY)", "(required)" and a colon. "Current Date" and
  "Todays Date" join the signing labels.
- Only "Date", "Today's Date", "Current Date", "Date Signed", "Signature
  Date" and "Date of Signature" get today. Birth, start, available and
  graduation dates never do (test).
- The plain `<input type=date>` and MM/DD/YYYY text path already worked
  (`key: today`, `fill.test.js`); unchanged.

## Not known

The live DOM was not inspected; the fix covers wrapper and label shapes
Workday is known to draw. Check on a real Self Identify step.
