# Closing jobs their employer closed (2027-01-01)

## What changed

- Each round asks jobs' own pages whether they closed (`gone.py`, `gone_links.py`).
- Admins get Close Job on the job page, in the Tracker and on reports. Anyone gets Report Job for one picked Tracker row.
- Migration `f5b9d2c8e641` adds the reasons `link_gone` and `closed_by_admin`.

## Decisions

- Every job's site is asked, not only known ones (Raymond, 2027-01-01), so links open through the company logo reader's address check.
- A list cannot reopen a `link_gone` job; nothing imported reopens a `closed_by_admin` one.
- Workday is left out (it refuses most reads from a data center) and so is Jobright (its pages are never opened).

## Left

- Sites that answer 200 for a closed job go unnoticed.
- Raymond asked about hourly scraping. Suggested: keep full rounds as they are and add a small hourly run of the public lists and busy boards. Not built.
