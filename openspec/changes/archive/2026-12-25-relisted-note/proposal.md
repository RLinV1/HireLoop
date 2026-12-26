## Why

Employers and public lists put old jobs up again. HireLoop never said so, though a job open for months may be hard to fill or not really hiring (#327).

## What Changes

- The job page says "First listed Nov 12, listed again Dec 20" for a job put up again.
- The import keeps a job's first date when its date moves more than 7 days, and the newest date of Jobright's copies.

## Impact

- `backend/`, `scraper/` (one field) and the website's job page.
- Migration `b4d8f1a63c27` adds `job_postings.first_listed_at` and `relisted_at`. It must be applied before the deploy.
