## Why

A company can list one job on two of its boards: its main board and its campus board, two Workday sites of one tenant, or an old and a new hiring system. Each copy has its own link, so the Jobs page showed the same card twice. On the 2026-12-31 snapshot that was 28 copies, most of them BGE's and Astera Labs' campus boards. Raymond asked for better deduplication (2027-01-01).

## What Changes

- After each round's boards, two open board postings become one when they share a posting number on one site, or when they are on two boards of one company with the same title, the same place and dates within 3 days.
- Two numbers on one Workday site stay two jobs, and so do several openings on one board.
- The join is an admin merge with no admin: applications move, the copy stays closed and an admin can restore it. A restored pair, or one marked Not Duplicates, is never joined again.
- `JOBS_JOIN_COPIES=0` turns it off. `app/scripts/measure_copies.py` measures the rules on a feed file.

## Impact

Backend only: `app/scraper/board_copies.py`, `app/scripts/job_refresh.py`, `posting_key` moved to `same_job.py`. No migration. No app change: the Jobs page and Admin > Duplicates already show merged jobs.
