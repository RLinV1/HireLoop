## Why

On 2026-12-17 HireLoop was tried for the first time on a real Workday application, past sign-in, through My Information and My Experience to Application Questions 1 of 2. It found faults the mock Workday flow could not show: lists whose options did not match, work dates that Workday called invalid, a major answered with the wrong name, a resume that uploaded but was reported as refused, and question lists that all carried the same name. A re-fill also marked a right city red on Greenhouse.

## What Changes

- Workday names list options "LinkedIn not checked" and lists some twice. The words "checked" and "not checked" are dropped, and the click goes to the option's own text.
- A work date is typed in all its parts first, and the last box is left once. Workday checks a date when a box loses focus; before, it said "Invalid Date: 06/".
- A major takes its exact name first, then "Computer and Information Science(s)", then a close match. "Computer Science" no longer becomes "Applied Computer Science".
- Phone Device Type gets Mobile when a phone number is saved, marked to check.
- A resume counts as attached once the page shows its name (up to about 5 seconds). A file the page already shows is not uploaded twice. Workday empties its upload box after it takes the file.
- Workday labels its question lists "Select One Required". The question above (the legend) names them instead, also for sets of checkboxes.
- 18 or older gets Yes when nothing is saved, marked to check. A saved No wins.
- Sponsorship asked as "I do not need any sponsorship" or "I do need sponsorship" is answered from the saved answer, and left blank when the saved facts do not settle it.
- A menu in the page's header (Workday's Settings button) is not a field. A checkbox that is not required is no longer under Needs you.
- Fill again leaves a chosen react-select value alone. Before, a slow second search marked a right answer red.

Left to the applicant on purpose: felony, relatives, earlier employment, confidentiality and salary range questions.

## Impact

- `extension/src/content/fill.js`, `main.js`, `options.js`, `profile.js`, `scan.js` and `workday.js`.
- Tests in `extension/test/fill.test.js`, `options.test.js` and `workday.test.js`, and the fixtures `workday-apply.html` and the new `workday-questions.html`.
- No server change.
