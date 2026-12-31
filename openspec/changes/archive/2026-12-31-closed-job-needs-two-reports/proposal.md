## Why

When a batch tab found a job closed, the server closed the shared job posting for every user. Any student with the job in their queue could send that report, and one misread page did the same. The job then left everyone's Jobs page and queue until the next import, and a job a student added never came back.

## What Changes

- A closed report skips only that student's application.
- The posting closes once two different students have reported it closed. The same student twice counts once.
- Reports are kept in a new `closed_reports` table, which goes with the job and the student.

## Impact

The API's finish route (`POST .../applications/{job_id}/finish` with outcome `closed`). New migration `e3a8c5d1f7b2` (a new table, safe to apply before or after the deploy).
