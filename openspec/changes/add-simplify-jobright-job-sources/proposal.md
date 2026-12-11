## Why

The Jobs page looked stale. Board reads reach only companies in
`scraper/boards.csv` on hiring systems HireLoop can read, so about 40% of the
software postings Simplify and Jobright list (company sites such as Amazon,
Apple and Microsoft, and boards not yet in the catalog) never reached it.

## What Changes

- Each `jobs` round, after the board cycle, reads Simplify's
  (`SimplifyJobs/New-Grad-Positions`, `SimplifyJobs/Summer2027-Internships`)
  and Jobright's (`jobright-ai/2026-Software-Engineer-New-Grad`,
  `jobright-ai/2026-Software-Engineer-Internship`) public GitHub lists and adds
  their software postings.
- New column `job_postings.source` (`simplify`, `jobright` or NULL), migration
  `a7c3e9f1b250`; `JobListing.source` in the API; the job's page names the list.
- A board's own copy of a posting always wins; only a list read whole closes its
  postings; the board feed's close step never closes a list posting.
- `JOBS_LISTS=0` turns the step off; `selfhost/NO-PHONE-HOME.md` lists the host.

## Impact

- Code: `scraper/workit_scraper/lists.py`, `backend/app/scraper/lists.py`,
  `backend/app/scripts/job_refresh.py`, `backend/app/scripts/import_jobs.py`,
  the job page (`frontend/src/app/(seeker)/jobs/[jobId]/job-view.tsx`).
- Database: one nullable column, a CHECK and a partial index. Applied by the
  stack's `migrate` service on the next `up --build`.
- Network: four files from `raw.githubusercontent.com` per round.
