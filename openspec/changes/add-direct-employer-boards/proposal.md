# Add employers' boards for companies Jobright lists

## Why

Raymond wants a job to open the employer's page, not jobright.ai first, and more places to read jobs from. A Jobright job gets the employer's link only when HireLoop reads that employer's board. On 2026-12-31, 10,060 recent Jobright jobs were at 3,458 companies with no board in the catalog.

## What Changes

- 106 boards of 105 employers join `scraper/boards.csv`, all on hiring systems HireLoop already reads. Each was read live on 2026-12-31 with the scraper's own reader and listed a job with the title and city of a Jobright job.
- One of them replaces Condé Nast's old Workday address, which no longer answers.
- Six companies that Jobright names differently are paired with their board, each only at its own website (Southwest, Gerber Collision, North Carolina, Oklahoma, RSM and Patterson).

The new boards cover at most about 405 recent Jobright jobs. The dates and the "one posting fits" rule can refuse some.

## Impact

- `scraper/boards.csv`, `backend/app/scraper/same_job.py`. No migration. The scraper contacts 105 more career sites, under the same robots.txt rules and pace.
- Left out: `talentpluto`, which looks like a recruiter's board, and North Carolina's board, which the catalog already has.
