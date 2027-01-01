# Read the SuccessFactors sites that draw tiles

## Why

Ten companies' SuccessFactors careers sites draw their postings as tiles. HireLoop's reader looked only for table rows and a "Results 1 – 25 of N" count, found neither, and took each site for an empty board. 2,110 postings were missed and nothing reported it. Issue #728 also left four sites' terms unread, and issue #726 asked whether Cornerstone and Avature can be read.

## What Changes

- The SuccessFactors reader reads tiles as well as table rows.
- A page with no count is an empty board only when it says it has no results. Otherwise the read fails and says why.
- A tile that names no place takes the place on the posting's own page.
- Gulfstream and Lincoln Financial are retired: their terms forbid robots.
- Dover and MANN+HUMMEL point at the careers sites they moved to.
- Cornerstone and Avature are not built. `scraper/docs/coverage.md` says why.

## Impact

- `scraper/`: the SuccessFactors reader, `boards.csv`, `discovery-review.json`, docs
- No migration, and no new kind of outbound call
