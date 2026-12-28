# Workday jobs from the snapshot

## Why

Workday turns most requests from a cloud server away. The live site has ever read 155 of 1,731 Workday boards, and GitHub's scraper reads boards it cannot. On 2026-12-28 GitHub's snapshot held 81 Workday jobs the live site lacked, but a stack reads the snapshot only while its Jobs page is empty.

## What Changes

- Each round adds the newest snapshot's Workday jobs from the last two weeks that the stack does not hold.
- A job the stack already holds, open or closed, is left alone.
- `JOBS_SNAPSHOT=0`, or an empty `JOBS_SNAPSHOT_URL`, turns it off.

## Impact

- `backend/app/scraper/snapshot.py`, `backend/app/scripts/job_refresh.py`
- One more download from `raw.githubusercontent.com` each round (`selfhost/NO-PHONE-HOME.md`).
