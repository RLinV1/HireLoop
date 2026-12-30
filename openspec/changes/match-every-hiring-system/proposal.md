# Know a listed job on every hiring system

## Why

The panel offered Add to Tracker on jobs the Jobs page already lists. Workday was fixed first. Oracle, iCIMS, Ashby, SuccessFactors and the rest had the same problem: one job has several addresses, and HireLoop compared the address, not the job.

## What Changes

- A job is matched by its hiring system's own id, on every system in the list and on companies' own careers sites.
- A link with no id in its path matches the same page with the same job in its query.
- The listing's form link counts as well as its apply link.

In the 2026-12-30 snapshot, 3,971 of 3,974 links now name their job by id (2,588 before), the other 3 match by their query, and no two listings share a name.

## Impact

- `backend/app/services/job_links.py`, `backend/app/queries/applications.py`. The panel's check, saving by link, tracking and the feed import share them.
- Not covered: Jobright listings, whose link is jobright.ai's page and not the employer's.
