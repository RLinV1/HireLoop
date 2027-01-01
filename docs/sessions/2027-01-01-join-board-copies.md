# 2027-01-01: One job on two of a company's boards becomes one

- Raymond asked for better deduplication. The stack's worker joined postings only by apply link, so a job a company lists on two of its boards showed twice. The CLI's `shortlist.pick` joined only a Workday requisition on two sites, and the stack never ran `pick`.
- **Measured on the 2026-12-31 snapshot (3,499 postings):** 33 pairs on two boards of one company with the same title and place. 28 are copies (BGE's `bgeinc` and `bgeinccampus`, Astera Labs' `asteralabs` and `asteraearlycareer2026`). The other 5 are two requisitions on BMO's one Workday tenant and think-cell's two openings on each of two boards.
- **Built:** `backend/app/scraper/board_copies.py`, run each round after the boards and the snapshot, before the lists. It joins through `merge_jobs` with no admin, so Admin > Duplicates can restore a join for 90 days, and a restored pair or one marked Not Duplicates is never joined again. At most 300 joins a round. `JOBS_JOIN_COPIES=0` turns it off.
- `posting_key` moved from `lists.py` to `same_job.py` so the rules load without the database. `app/scripts/measure_copies.py` runs them on a feed file.

**Decided:** a job with several openings on one board (Kong's four, Farmers' agencies) stays several jobs: each is a posting someone applies to. Two numbers on one Workday site stay two jobs, as the lists already rule. A requisition on two Workday sites joins only when both name one place, since a merge keeps one place.

**Not checked:** the stack's own database was not read, so how many copies it holds is measured only on the snapshot. The pass's database tests run in CI.

**Left:** showing several openings of one job as one card (a Jobs page change) is an idea, filed as an issue. Admin > Duplicates shows a join with no admin like any other; a label saying HireLoop made it is a small website change for later.
