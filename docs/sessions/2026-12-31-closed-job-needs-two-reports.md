# 2026-12-31: a closed job needs two reports

## What changed

- `finish` with outcome `closed` used to close the shared job posting at once. Any student with the job queued could hide it from everyone until the next import, and a student-added job stayed closed for good. Now it records a row in the new `closed_reports` table and closes the posting only once two different students have reported it (`CLOSED_REPORTS` in `app/auto_apply/queries.py`). The posting row is locked first, so two reports at once are counted in turn.
- Migration `e3a8c5d1f7b2`: the new table, RLS on with no policies. Safe before or after the deploy.

## Decisions

- Two reports, not a page check by the server: the server never fetches hiring-system pages for this.
- No retention rule: rows go with the job posting (cascade), which the import deletes when old.

## Left

- A job only one student ever queues (most added jobs) is no longer closed by a report. That student's own application is skipped, which is all they need.

## Pick up

`tests/test_closed_reports.py`.
