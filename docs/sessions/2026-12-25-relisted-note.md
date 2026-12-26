# Say when a job was listed again

Issue #327. `job_postings.first_listed_at` and `relisted_at` are set together
when a job was put up again. What counts is in `backend/app/models/CLAUDE.md`.

**Before deploying:** apply migration `b4d8f1a63c27` (two nullable columns). It
was checked offline only.

Known gaps:
- Jobs relisted before this show no note: their first date was not kept.
- An employer that relists under a new link makes a new job, with no note.
- When Jobright drops the older copy and keeps only a newer link, that is a new
  job too, and the note goes.

`posted_at` did not change, so the feed's order and window are the same.
