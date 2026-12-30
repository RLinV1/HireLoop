# Fix answers found wrong on real forms

## Why

Filling real postings with a made-up applicant showed two wrong answers and
several blanks for facts the applicant had saved:

- A Computer Science degree picked "Engineering (Non-Computer Science)" (Veeva).
- A question about ever working for a government was answered No from the
  veteran status (Snowflake).
- Sponsorship and work authorization questions were left blank when they gave
  examples from other countries, or had two "Yes" options (Snowflake, ShopBack).
- The panel cut long questions mid-word before the question itself.

## What Changes

- An option that rules a field of study out is never its match.
- A government employment question is left to the applicant.
- Examples from other countries no longer hide a sponsorship question, and two
  "Yes" options are told apart by the saved sponsorship answer.
- "Where have you most recently worked?" gets the current company, and an "If
  you selected Other" box is not drafted.
- The panel shows a long label's question, cut on a whole word.

## Impact

- Affected specs: extension-field-answers
- Affected code: `extension/src/content/` (matcher, options, fill, panel, text)
