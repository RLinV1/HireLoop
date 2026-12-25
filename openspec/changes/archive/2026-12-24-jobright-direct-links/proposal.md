## Why

Jobright's public list links every job to jobright.ai, not to the employer. It
names one job several times, and it lists old jobs again as new: of 475 open
Jobright jobs, 276 were first added before the day Jobright listed them, one of
them in June 2025. Raymond asked for direct links, no duplicates and true dates.

## What Changes

- A Jobright job is dated by the time in its own id when that is earlier than the listed day. Older relistings then leave the two-week Jobs page by themselves.
- When the company's own board lists the same job, HireLoop uses the employer's link and the board's date, and the job becomes that board's job. This also covers titles the early-career filter drops. Any doubt keeps the jobright.ai link.
- Jobs are compared by company, title words and place, so a copy with a slightly different title is found, and the same title in another city is another job.
- Jobright's own copies of one job become one job with all their places.
- A job its board closed does not come back from Jobright's list.

## Impact

`scraper/workit_scraper/lists.py`, `backend/app/scraper/` (`lists.py`, the new `same_job.py`, `worker.py`), `job_refresh.py`. No migration, no new request to any site, and jobright.ai is still never read.
