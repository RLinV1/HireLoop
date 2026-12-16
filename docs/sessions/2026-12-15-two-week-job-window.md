# 2026-12-15: Jobs from the last two weeks only

Raymond: "Currently the job scraper is doing very old jobs condense it down to only the last 2 weeks jobs", then "Users can filter time too based on last 24 hrs, etc".

## What we found

In the published snapshot (19,160 postings) only 19% went up in the last two weeks; 61% were over a month old. 1,367 had no date: TikTok gives none (1,209), and some Rippling, iCIMS and Workday postings ("Posted 30+ Days Ago" reads as no date).

## What changed

- The window is 14 days, in `shortlist.RECENT_DAYS` (scraper) and `app/scraper/constants.py` (backend).
- A posting is dated by the employer's date; with none, the scraper uses when it first saw it and the Jobs page uses when it was first imported. A posting with no date at all counts as new.
- The scraper's feed and page reads, the board worker's imports, and the Jobs page's list, count, Best match, Home and filter counts keep to the window. A job read by id (Tracker, auto apply) does not.
- Date Posted: Past 24 Hours, Past 3 Days, Past Week, Past 2 Weeks (`posted_within` 1 to 14).
- `check_feed` compares the new snapshot with only the old one's still-recent postings.

## Left for later

- The first CLI import after this closes most of a store as `filtered_out`; run it with `--allow-mass-close`.

## Checked

- Scraper `uvx pytest`, the whole backend suite against Postgres, the frontend filter tests. Prettier was not run here (no `node_modules`); CI runs it.
