# Switch each company's links as soon as its boards are read

## Why

Jobright jobs took the employer's link only after a round had read every board. Each deploy restarts the round, so on 2026-12-30 no link had switched half an hour after the change that added them went live.

## What Changes

- After each saved batch of boards, the stored Jobright jobs of every company whose boards are all read take their employer's link, and that is saved at once.
- The step at the end of the round stays, for new jobs and copies.

## Impact

- `backend/app/scraper/lists.py`, `backend/app/scraper/worker.py`. No migration and no extra request.
