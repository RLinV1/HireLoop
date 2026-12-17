# 2026-12-17: filling a real Workday application

Branch `fix/fill-real-workday-steps`.

## What changed

On 2026-12-17 HireLoop was tried on a real Workday application for the first
time (Arkansas Blue Cross), past sign-in, through My Information and My
Experience to Application Questions 1 of 2. The mock Workday flow had not
shown these faults.

- **Options.** Workday words list options "LinkedIn not checked" and lists
  some twice, so none matched. `promptOptionText` in `workday.js` drops
  "checked" and "not checked", and the click goes to the option's own text.
  A list counts as answered once its shown options change.
- **Dates.** Work dates showed "Invalid Date: 06/". Workday checks a date
  when a box loses focus. `setDate` now types every part first, then leaves
  only the last box. Confirmed live: no date errors.
- **Major.** "Computer Science" was answered with "Applied Computer
  Science". The order is now the exact name, then "Computer and Information
  Science(s)", then a close match (`otherNames` in `options.js`).
- **Phone Device Type** gets Mobile when a phone is saved (`phone_type`), as
  a review result.
- **Resume.** It uploaded, yet the panel said "This page wouldn't take the
  file". Workday empties its upload box after taking the file. `attach` in
  `fill.js` counts the file once the page shows its name, waiting up to about
  5 seconds, and does not upload a file the page already shows twice. The
  cover letter file and the panel's resume switch use it too.
- **Question names.** Workday labels its question lists "Select One
  Required". `scan.js` now uses the legend above (`ownLegend`), also for
  checkbox sets. Confirmed live.
- **18 or older** is Yes when nothing is saved, marked to check. A saved No
  wins. This is the user's own decision.
- **Sponsorship** asked as "I do not need any sponsorship" or "I do need
  sponsorship" is answered from the saved answer, and left blank when the
  saved facts do not settle it.
- **Noise.** Header menus (Workday's Settings button) are not fields. A
  checkbox that is not required no longer stands under Needs you.
- **Fill again** leaves a chosen react-select value alone (Greenhouse's
  Location (City)). Before, a slow second search marked a right answer red.
  On the user's posting the city was picked right in 5 of 5 fills.

## Found in review

- A major is searched by each of its names for an exact option first; a close
  match counts only after that. A list that shows only what you typed would
  otherwise still give "Applied Computer Science".
- 18 or older is Yes only for a question about age, never "18+ months of
  experience" or "18 or more credits".
- A file counts as attached only when its whole name stands near its own
  upload box, not anywhere on the page.
- An empty list beside a chosen one in the same container is still empty.
- Two lists under one legend keep their own names.

## Decisions

- Felony, relatives, earlier employment, confidentiality and salary range
  questions stay with the applicant on purpose.
- A default of Yes for 18 or older is marked to check, so it is never silent.
- Keep to what Workday shows, not what a mock flow suggests.

## Left

- Not checked live yet: LinkedIn and Mobile picked by HireLoop itself,
  sponsorship, the major's new order, the resume note, and the steps after
  Application Questions 1.
- Only 2 of 4 skills (PostgreSQL, TypeScript, not Python or Docker) were
  added live. The reason is unknown.

## Pick up

`npm test` (366 pass) and `npm run lint` in `extension/`. The new tests are in
`test/fill.test.js`, `test/options.test.js` and `test/workday.test.js`; the
fixtures are `test/fixtures/workday-apply.html` and `workday-questions.html`.
For a real Workday, use `npm run test:workday-live` in a real window with a
person signing in.
