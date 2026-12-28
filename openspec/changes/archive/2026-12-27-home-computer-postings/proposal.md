# Read Workday and iCIMS from a home computer

## Why

Workday's bot check refuses most requests from Google Cloud and GitHub, and fewer from a home network. The live site has read 13 of the 1,527 boards on `wd1`, `wd3` and `wd5`. On Windows the scraper could read none, because an expired root certificate failed every Workday request.

## What Changes

- `scraper/publish_from_home.py`, run by hand, reads only Workday and iCIMS boards and pushes their jobs to the `home-postings` branch.
- The Scrape jobs workflow adds those jobs to the snapshot.
- Each round adds the snapshot's iCIMS jobs as well as Workday's, matches them by posting number as well as link, and does so before it reads Simplify's and Jobright's lists, so no job shows twice.
- On Windows the scraper leaves expired root certificates out.

## Impact

- `scraper/`, `backend/app/scraper/snapshot.py`, `backend/app/scripts/`, `.github/workflows/scrape-jobs.yml`
- No migration. Pace and robots.txt rules are unchanged.
- iCIMS has been offline since 2026-12-17, so it adds nothing until it returns.
