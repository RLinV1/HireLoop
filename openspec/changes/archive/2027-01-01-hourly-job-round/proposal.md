# A small round every hour

## Why

People want to be the first to apply, but a new job can wait three hours and a whole round before it shows. Running the full round hourly is a poor trade: the snapshot scrape takes 20 to 29 minutes and most boards have not changed.

## What Changes

- Between full rounds, the `jobs` service runs a small round every hour: the public lists first, then the company boards that had a new kept posting in the last three days, the quick hiring systems first and the slow ones (Oracle, Jibe, Eightfold, BrassRing, then Workday) last.
- It adds only postings HireLoop does not hold yet, and tells the followers of a company. It closes no board job, and it is not one of the two reads that close one.
- Boards it could not read wait for the next round. Scrape Health shows admins one message that says how many and why.
- `JOBS_HOURLY=0` turns it off.

The full round stays at `JOBS_REFRESH_HOURS` (3) and the GitHub snapshot at every 6 hours.

## Impact

- Code: `job_refresh.py`, `worker.py`, `schedules.py`, `lists.py` and `scrape_health.py` in `backend/app/`; the admin Scrape Health page.
- Settings: `JOBS_HOURLY` in `selfhost/docker-compose.yml` and `selfhost/.env.example`.
- No migration. No new host is contacted; the same hosts are asked more often (`selfhost/NO-PHONE-HOME.md`).
