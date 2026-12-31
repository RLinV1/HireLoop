# 2026-12-31: report, merge and restore duplicate jobs

## What changed

- Report as Duplicate in a job's menu. Admins get a notification and a Duplicates tab on the Admin page.
- An admin picks which job to keep, there or on rows picked in the Tracker. Everyone's applications move to it.
- Restore undoes a merge for 90 days. How it works: `docs/job-pipeline.md`.
- Migration `a4e8c1d7b265`, after `e3a8c5d1f7b2`. It must run before the code that reads it.

## Decisions

- On the same pull request as the two closed reports rule (686), as Raymond asked.
- "Delete" closes the copy and hides it. The row stays, so a scrape can't bring it back and Restore can.
- Every admin can merge, not only the main one. Both are written to the server log.
- A merge waits while someone else is filling that copy: the extension holds the job's id.

## Left

- No list of settled reports or restored merges.
- The phone apps' menus do not offer Report as Duplicate.

## Pick up

`backend/tests/test_duplicate_jobs.py`, `backend/app/services/merge_jobs.py`.
