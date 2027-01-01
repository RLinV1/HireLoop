## Why

Raymond found a closed job (Founding Software Engineer at Signed Talent) still open in HireLoop. SpeedyApply's list still named it, and HireLoop never asked the employer's page. He could not report it from the Tracker, and as an admin he could not close it: any later import would have opened it again.

## What Changes

- Each round asks up to 1,500 jobs' own pages whether they closed, and closes the ones that did.
- An admin can close a job for everyone from its page, the Tracker or a report. No import opens it again. The message has Undo.
- One picked row in the Tracker can be reported, for any reason.

## Impact

- `scraper/workit_scraper/gone.py`, `backend/app/scraper/gone_links.py`, `backend/app/services/close_jobs.py`, two admin API routes.
- Migration `f5b9d2c8e641`: two more values in the `closed_reason` check.
- New outbound requests, off with `JOBS_CLOSED_CHECK=0`.
