## Why
While recording the Workday showcase (2026-12-11), the extension flagged
Workday's "Employee ID (if applicable)" text box on the Self Identify step
as the disability question: its id, `selfIdentifiedDisabilityData--employeeId`,
contains "disability", and the matcher read that as the field's meaning.
A self-identification answer is always an option, never free text, so a
text box can't ask it.

## What Changes
- The self-identification rules (gender, race, Hispanic or Latino, veteran,
  disability, pronouns, transgender, sexual orientation) match only option
  fields (select, radio, checkboxes, buttons, combobox, listbox, checkbox).
- The mock Workday flow (`extension/test/fixtures/workday-apply.html`) gets a
  plain, readable style for demos; its behaviour is unchanged.

## Impact
- Code: `extension/src/content/matcher.js`, `extension/test/matcher.test.js`,
  `extension/test/fixtures/workday-apply.html`.
- A text box that only names one of these topics in its id is no longer
  flagged; option fields are matched as before.
