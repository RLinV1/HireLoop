# 2026-12-24: Up Next tells a failed resume list from an empty one (#282)

## Problem

Auto Apply's Up Next shows each queued job's resume: the student's pick,
else the run's own rule (`pick_resume` in `backend/app/auto_apply/queries.py`),
worked out on the page from the built and uploaded resume lists. The page
read a failed list as `[]`, so when either list failed to load, every queued
job with no pick said "Choose Resume", while the run still sent the tailored
or default resume.

## What changed

- `frontend/src/app/(seeker)/auto-apply/resume-rule.ts` (`ruleResume`) holds
  the rule, as a pure module with tests. A list that failed is `null`. The
  pick is `unknown` only when the answer hangs on a list that didn't load: a
  loaded built list with a tailored or default resume still decides.
- A row with an unknown pick (`resumeUnknown`) says "Not Loaded" in the
  Resume cell (still a button that opens the picker, which reads the lists
  itself and shows its own error), and `ResumesNotice` over Up Next says the
  resumes aren't loading and that the tailored or default resume still goes
  out, with Try Again (a server re-read).
- A default upload with no file name shows as "Uploaded Resume", not as
  Choose Resume, since it is the one that goes out.

## Checks

`npm run typecheck`, eslint and prettier on the changed files, `npm test`
(413 pass, 5 new in `resume-rule.test.ts`), OpenSpec archive and strict
validate.
