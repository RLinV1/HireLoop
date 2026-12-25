# The daily digest follows Job Preferences

## Why

The daily digest left out hidden job sources but ignored every other Job Preference, so it could email a job the Jobs page and Home would not show: the wrong job type, workplace, place or pay (issue 325).

## What Changes

- The digest picks its matches through the same preference filters as Home's Top Matches.
- A day with no match inside the preferences sends no digest, as a day with no match does now.

## Impact

- Capability: `job-sources`.
- Code: `backend/app/services/job_alerts.py`, `backend/app/routers/jobs.py` (`preferred_filters`).
