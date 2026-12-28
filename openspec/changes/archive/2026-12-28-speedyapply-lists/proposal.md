# Jobs from SpeedyApply's lists, and descriptions for list jobs

## Why

Workday's bot check refuses most of the scraper's requests, so many Workday jobs never reach the Jobs page. SpeedyApply's public GitHub lists name them with the employer's own link: 260 Workday jobs from the last two weeks on 2026-12-28, between 130 and 200 of them not held or listed elsewhere. Jobs from public lists also had no description.

## What Changes

- Each round reads SpeedyApply's four US lists (software and AI, internships and new grad) as a third public list, with the pay they state.
- A job two lists name is kept once: Simplify's, then SpeedyApply's, then Jobright's. A board's job still wins over all.
- Each round then reads the posting behind up to 300 list jobs with no description, where the hiring system allows it.
- The snapshot's full Workday or iCIMS posting takes the place of a list's copy that has no description.
- Job Site and Job Sources offer SpeedyApply.

## Impact

- Migration `b4d9e2a7f613` widens the `job_postings_source` check.
- `JOBS_LISTS=0` turns all of it off.
