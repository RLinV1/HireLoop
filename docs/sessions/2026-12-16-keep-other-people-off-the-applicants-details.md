# 2026-12-16: other people's boxes never get the applicant's details

Branch `fix/other-people-on-forms`.

## What changed

Found on a live Lever form whose two reference blocks have no heading: they
were filled with the applicant's own name, email, phone, employer and title.

- `matcher.js` has a new `matchAll(fields)`, and `fill.js` `fillAll` uses it
  instead of matching each box alone.
- A name, email, phone, employer or title box under a section heading of
  references, a reference or an emergency contact (`OTHERS_SECTION`; a
  heading with "job" in it, such as "Job reference: R-10293", does not
  count) is left blank.
- A "Relationship" box (also "Relationship to you") marks the block around
  it as another person's: the contact boxes before it, back to the name,
  and the ones after it. After a box for another person's name, a phone or
  email is theirs once the applicant has already given their own. A
  question like "What is your relationship to the company?" changes
  nothing.
- When a form repeats the same job or school question (the same fact and
  label), only the first gets the saved job or school (`BACKGROUND_KEYS`).
  Later ones are left blank, so one job is never listed twice.
- A question about a degree's final or overall grade or mark is a written
  question, not `degree_completed`.
- The review gives the reason: "About someone else: fill it in yourself" or
  "Another job or school: fill it in yourself" for a required box.
- Tests: seven new tests in `extension/test/live-questions.test.js`.

## Decisions

- A blank box is better than the applicant listed as their own reference.
- The block is found by the form's own words (a heading or a Relationship
  box), not by guessing from the order of boxes alone.

## Left

- A block with neither a heading nor a Relationship box is not found.
- The wordings came from real postings.

## Checked, no work needed (so nobody repeats it)

- The AI draft cap's small overshoot is deliberate
  (`backend/app/services/usage.py`).
- A Chrome restart loses no queued job: the server hands queued ones out
  again, and needs_you ones reopen when picked.
- A page that restyles the AI button changes nothing that matters: only a
  real press drafts.

## Pick up

`npm test` and `npm run lint` in `extension/`.
