# Link more Jobright jobs straight to the employer

## Why

Raymond asked why these jobs open jobright.ai and not the employer's job board. Jobright does not publish the employer's link, and its page is behind a bot check, which HireLoop does not get around. HireLoop finds the link on the employer's own board instead, but on 2026-12-30 only 2,309 of 12,696 recent Jobright jobs were at a company it matched to a board.

## What Changes

- Company names are compared without spaces ("U-Haul", "Uhaul").
- 42 companies that Jobright and the catalog name differently are paired, each by name and website.
- 66 company job boards are added. Each was read and lists a job with the same title in the same city as a Jobright job of that company.

Of the Jobright jobs checked, 365 match exactly one posting on these companies' boards.

## Impact

- `backend/app/scraper/same_job.py`, `scraper/boards.csv`.
