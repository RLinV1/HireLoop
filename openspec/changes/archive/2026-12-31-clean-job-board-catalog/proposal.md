## Why

An audit of the job board catalog on 2026-12-31 found a hiring system's sales demo, nine boards that no longer exist and twelve boards with a wrong or unclear company name. Six pairs of different companies also counted as one, because the matching drops words like "Group" and "Corp", so a Jobright job could get the other company's link. And a stack that had already stored a board kept reading it after the catalog dropped it.

## What Changes

- Twelve boards leave the catalog and are marked rejected, two of them AI training and paid study gigs (Raymond's call)
- Twelve boards get their right company name
- Companies that share a name (Boyd, Ontic, Roadrunner, Brunswick, Andersen, Brain, Figure) match only their own boards
- A board the catalog drops is not read again, and a corrected name reaches the board's stored jobs at its next read

## Impact

`scraper/boards.csv`, `scraper/discovery-review.json`, `same_job.py` and `schedules.py` in `backend/app/scraper/`. No migration. Stored jobs of a dropped board leave the Jobs page as they pass two weeks.
