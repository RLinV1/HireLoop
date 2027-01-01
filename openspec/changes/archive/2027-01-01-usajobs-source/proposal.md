## Why

Federal Pathways internships and recent-graduate jobs are on USAJOBS, which has an official search API with a free key (issue #725). Its terms allow reusing its public data, commercially or not, but forbid sharing a key, so the live site cannot hold one for everyone.

## What Changes

- A self-hosted stack that sets `USAJOBS_API_KEY` and `USAJOBS_EMAIL` reads USAJOBS' search API each round (the students and recent graduates hiring paths) and adds its jobs with `source` `usajobs`. Unset, nothing is sent. The live site never reads it.
- `usajobs` joins the Job Site filter, Settings > Job Sources and the admin's Scrape Health (shared contract, web, Android, iOS).
- Migration `f2d8b6a4c917` allows `usajobs` in `job_postings.source`.
- A line in `selfhost/NO-PHONE-HOME.md`, the Compose file and `.env.example`.
- Out of scope: descriptions (the job's page is not on a hiring system the scraper reads) and other hiring paths.

Pull request: `feat(scraper): USAJOBS as an optional source with each stack's own key`.

## Impact

`scraper/workit_scraper/lists.py` and `web.get` (a User-Agent an API asks for), `backend/app/scraper/lists.py`, `config.py`, `services/job_sites.py`, models and schemas, one migration to apply before deploying. Off by default.
