# 2026-12-16: keep "state" and "school" to their own questions

Branch `fix/answers-from-larger-sample`.

## What changed

- In `extension/src/content/matcher.js` the state rule ignores "state" used
  as a verb (`please state`, `you state`, `to state`) and a question that
  names a hometown. "State" and "State of Residence" still get the
  applicant's state.
- The school rule ignores a label with "major" or "minor". A school's major
  then matches the field of study rule, so it gets the field of study. A
  minor matches nothing and stays blank.
- One test, "near misses from a larger live sample", in
  `extension/test/live-questions.test.js`.

## Decisions

- A blank box the applicant fills is better than their state in a question
  about an expiry month or a hometown.
- The OpenSpec change modifies "A question that only looks like a saved
  answer is left blank" instead of adding a requirement.

## Left

- The wordings came from real postings. More near misses will turn up; add
  them to the lists and to the same test.

## For the next person: real Workday pages

Automated runs of real Workday pages do not work from the test browser:
Workday's bot protection answers it with HTTP 429 and a challenge. Do not
work around that. Use `npm run test:workday-live` in a real window with a
person signing in (`extension/README.md`, Test).

## Pick up

`npm test` and `npm run lint` in `extension/`.
