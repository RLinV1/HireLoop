# 2026-12-16: closed boards and two work questions answered wrongly

Branch `fix/closed-boards-and-reversed-answer`.

## What changed

- `closedPosting` in `extension/src/content/job.js` now knows two more
  signs of a closed job. iCIMS sends it to its job search
  (`/jobs/search`) with `notFound=1`. Greenhouse sends it to the company's
  board (a one-part path such as `/acme`) with `error=true`. Both are
  reported Closed, not Needs you. A Greenhouse job page (`/acme/jobs/1`)
  is never read as closed from that flag. The check now tries every entry of
  the list, not only the first one for the host.
- `matcher.js`: "Will you in the future require authorization to legally
  work in the United States?" is a sponsorship question (`NEEDS_PERMIT`).
  Before, it matched work authorization, so a US citizen got Yes. Now a
  citizen gets No and a student who needs sponsorship gets Yes.
- `matcher.js`: "Are you permanently authorized to work ...?" is answered
  from `us_work_unsponsored`: yes only when the applicant is authorized and
  needs no sponsorship. A student who needs sponsorship gets No.
- Tests: "a posting its hiring system says is closed is known, and only
  then" in `extension/test/queue.test.js`, and "needing authorization later
  and being authorized for good are not today's authorization" in
  `extension/test/live-questions.test.js`.

## Live numbers

Real postings were run through the extension in runs r6 to r12: 416
postings in all (some were run more than once), 22 closed and 394 open. A
form was reached on all 394 open ones. 8 of the 22 closed ones were not
marked closed at the time. The six of those rechecked live on this branch
are now marked closed.

Workday is not in those numbers. Real Workday pages could not be run that
way.

## Decisions

- Closed means the hiring system says so, by its own words or address. A
  flag on a job page itself is not enough (Greenhouse).
- A wrong Yes on a work question is worse than a blank box, so a question
  that is not clearly one thing is left to the applicant.

## Left

- Two of the 8 are not among the six rechecked; this note does not say how they ended.
- Other hiring systems may send a closed job somewhere new. Add the address
  to `CLOSED` in `job.js` and to the test.

## Pick up

`npm test` and `npm run lint` in `extension/`.
