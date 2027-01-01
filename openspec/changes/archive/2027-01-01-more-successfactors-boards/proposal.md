## Why

Raymond asked for more job boards (2027-01-01). Over 800 links on the public lists point to SuccessFactors careers sites that `boards.csv` does not hold, because those links carry no `ats=successfactors` mark and discovery cannot propose them.

## What Changes

- Ten SuccessFactors careers sites join `boards.csv`: Amtrak, BWXT, Black & Veatch, Bunge, Celestica, Dana, Hatch, Lincoln Electric, MIT Lincoln Laboratory and the New York Power Authority. Each one's search page, robots.txt and terms were read.
- Six sites whose terms forbid robots are `rejected` in `discovery-review.json`.
- `scraper/docs/coverage.md` records what the lists link to that no reader reads, and each system's terms and robots answer.

## Impact

Scraper data and docs only: no code, no migration. Catalog data, so no spec change.
