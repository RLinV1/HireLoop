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
- The board fingerprint covers each kept posting's apply link as well as its id, so a
  posting whose link changes under the same id is imported again instead of closing.
- A board read once supports the postings it listed.
- The sources upsert is one statement over `unnest` arrays.

## Merge order

This change needs `fix/keep-page-facts` first, and it is on main. The new fingerprint
makes every board read "changed" once, and without that fix an import wipes the facts
read from a posting's page.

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

Each unchanged read now upserts one row per listed posting, in one statement of four
array parameters per batch of boards. Before, one UPDATE per batch rewrote every source
row those boards had ever had, which is at least as many rows.

After the upgrade every board is imported once more. An unchanged posting is left alone
by the upsert, and a closed one its board still keeps opens again.

## Apply links

A link that differed from read to read would make its board read "changed" every time.
Bamboohr, jibe, jobvite, oracle, smartrecruiters and tiktok links are built from the
token and the posting id. Workday, successfactors and eightfold add the path the board
gives to a fixed host. Ashby, greenhouse, lever, icims, jazzhr, pinpoint, recruitee,
rippling and workable pass on the board's own link. No reader adds a timestamp or a
session value; that no board itself varies its links has not been checked against live
reads. A link already identifies a posting, so one that varied would store a new
posting at every changed read today.

## What remains

- A posting whose link changes is stored as a new posting, and the old link closes, as
  on any changed read before.
- A closed posting listed again on an unchanged board stays closed until a changed read
  keeps it, as before.

## Impact

`backend/app/scraper/closures.py`, `backend/app/scraper/worker.py`. No schema change.
