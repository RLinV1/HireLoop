## Why

The stack's scraper saved a job type and level only from a posting's own page,
and reads 500 pages a cycle. On a real install 15,124 of 16,698 open postings
had no type, 9,682 of them with "Intern" or the like in the title, so the
Internship filter hid them. Another 95 internships whose page said "full-time"
or "part-time" showed as that type.

## What Changes

- An internship's type is `internship`, with the level `student`, from its
  title at once, whatever hours its page states. The repo's feed already did
  this.
- Another posting whose type nothing states is `full_time`, level `new_grad`,
  as `docs/job-pipeline.md` says.
- A type read from the page is never replaced by that fallback.
- A data-only migration, `d3e8b7c1f460`, gives stored postings the same types.

## Impact

`backend/app/scraper/descriptions.py`, `backend/app/scraper/worker.py`,
`backend/app/scripts/import_jobs.py` and one migration. No schema change.
