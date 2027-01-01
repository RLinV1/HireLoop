# Keep every recent internship Jobright lists

## Why

Raymond asked that every job type on Jobright's boards is scraped. Its entry-level jobs already were (96% of 628 sampled). Its internships were not (20% of 508): each internship list on GitHub names only its newest 100 jobs, HireLoop read it every three hours, and closed each internship that newer ones had pushed off.

## What Changes

- Each round also reads the versions of the 17 internship lists GitHub kept since the last round. The first round goes 13 days back.
- A Jobright internship no longer closes for leaving its list.

## Impact

- `scraper/workit_scraper/lists.py`, `backend/app/scraper/lists.py`. No migration. More requests to `api.github.com` and `raw.githubusercontent.com`; `JOBS_LISTS=0` turns them off.
- Links stay jobright.ai pages unless the company's own board lists the job.
