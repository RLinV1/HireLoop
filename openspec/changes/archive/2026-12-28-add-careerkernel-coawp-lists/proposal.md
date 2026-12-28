# Jobs from CareerKernel's and coawp's lists, each with its true level

## Why

Workday's bot check refuses most of the scraper's requests. Two more public lists name Workday jobs with the employer's own link: on 2026-12-28, CareerKernel's and coawp's lists held about 2,900 Workday jobs from the last two weeks that HireLoop did not hold or list. CareerKernel's full-time list is broad: it mixes early-career jobs with others, so its jobs cannot all be marked as new grad.

## What Changes

- Each round reads CareerKernel's full-time and internship lists and coawp's US internship list.
- A full-time job from CareerKernel is marked new grad or experienced only when its title or description says so. Otherwise it has no level.
- "Engineer" and "Engineer, New Grad" are one job only where both are known to be early career.
- A job CareerKernel stops naming after its 14 days is not taken as closed.
- Workday postings get their own share of the description reads, so refusals never crowd out the rest.
- Job Site and Job Sources offer both lists. A job's page credits them with links, as their CC BY 4.0 license asks.

## Impact

- Migration `d7b3f0c8a915` widens the `job_postings_source` check.
- `JOBS_LISTS=0` turns both lists off with the others.
