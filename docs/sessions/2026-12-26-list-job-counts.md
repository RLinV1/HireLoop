# 2026-12-26: Simplify and Jobright counts on Scrape Health

## What changed

- `GET /admin/scrape-health` answers `lists`: open jobs per public list, from
  `job_postings.source`. A list with none answers 0.
- Scrape Health has a Jobs from Public Lists card above Boards by Hiring System.

## Decisions

- Its own card, because that chart counts company boards and this counts jobs.
- Only jobs a list alone gave are counted. A job a board read also found keeps
  the board as its source, so the count is lower than the list's own length.

## Still open

- In the GitHub scrape of 2026-12-25 18:52 UTC, Workday read 0 of 1,731 boards
  (25 refusals in a row) and all 317 iCIMS boards rested over `robots.txt`.
  Three iCIMS board hosts looked up on 2026-12-26 had no address in DNS.
