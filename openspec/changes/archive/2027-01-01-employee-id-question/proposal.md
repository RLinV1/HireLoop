## Why
Raymond saved No for "Have you worked here before?" and Cisco's form still showed no saved answer. Cisco asks it as "Have you ever been issued a Cisco Employee ID or Cisco email address?", which HireLoop did not read as the same question. As a list, it took the words "email address" for the applicant's email.

## What Changes
- A question whether the company ever gave the applicant an employee ID, number or badge follows the saved answer.
- Such a question is never read as the email field.

## Impact
`extension/src/content/fill.js` and `matcher.js`. Saved answers do not change.
