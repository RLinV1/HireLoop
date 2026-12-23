# Close removed postings on unchanged boards

## Why

A read of a board whose kept postings had not changed marked every posting the board
had ever listed as seen, gone ones too. A read without a posting is "changed" and the
next one is usually "unchanged", so a removed posting stayed open unless two changed
reads came in a row. Separately, a posting that moved to a board read only once closed
while that board listed it.

## What Changes

- An unchanged read writes the board's own list to `job_sources`, as a changed read
  does. It still imports nothing.
- A board read once supports the postings it listed.

## An existing install

The old marks cannot be told apart from real ones, so the database cannot say which
postings are gone. Within about two reads of each board, all of them turn stale at
once. The surge guard refuses a cycle that would close more than half the published
scraped postings (over 20). A refused set is counted again every cycle, so it keeps
refusing until new postings bring the share down; board closures have no override.
Nothing closes while it refuses. The guard is unchanged.

Before upgrading, this read-only query gives the guard's total and the limits of what
can close:

```sql
WITH board AS (
    SELECT js.apply_url,
           bool_or(ss.prior_read_at IS NOT NULL AND js.last_seen_at < ss.prior_read_at) AS stale,
           bool_or(ss.prior_read_at IS NULL OR js.last_seen_at >= ss.prior_read_at) AS held
    FROM job_sources js
    JOIN scraper_schedules ss ON ss.id = js.schedule_id AND ss.enabled
    GROUP BY js.apply_url
)
SELECT count(*) AS total,
       count(*) FILTER (WHERE b.stale AND NOT b.held) AS would_close_now,
       count(b.apply_url) AS could_close_at_most,
       count(b.apply_url) FILTER (
           WHERE COALESCE(p.posted_at, p.created_at) < now() - interval '14 days'
       ) AS of_those_older_than_the_window
FROM job_postings p
LEFT JOIN board b ON b.apply_url = p.apply_url
WHERE p.company_id IS NULL AND p.status = 'published' AND p.added_by_student = FALSE;
```

If `could_close_at_most` is at most half of `total`, the guard cannot refuse. Above
that, `of_those_older_than_the_window` shows the likely size of the backlog; it is not
a count of gone postings (it holds old ones still listed, and misses recent gone ones).
The exact number is in the worker's "Surge guard: refusing to close N of M" log line.

## Cost

Each unchanged read now upserts one row per listed posting, in statements of 4,000 rows
(28,000 bind parameters, under asyncpg's 32,767). Before, one UPDATE per batch rewrote
every source row those boards had ever had, which is at least as many rows.

## What remains

- A board that changes a posting's link but keeps its id reads as unchanged: the old
  link closes after two reads and the new one is imported at the next changed read.
- A closed posting listed again on an unchanged board stays closed until a changed read
  keeps it, as before.

## Impact

`backend/app/scraper/closures.py`, `backend/app/scraper/worker.py`.
