## Why

The 91 SuccessFactors careers sites in `boards.csv` were added on robots.txt alone (issue #728). A careers site whose terms forbid robots or scrapers must not be read, whatever its robots.txt says.

## What Changes

- Each site's linked terms were read. 15 whose terms forbid robots, spiders, scrapers or other automated access are retired: their rows leave `boards.csv` and each is `rejected` in `discovery-review.json` with the reason.
- `scraper/docs/coverage.md` records every verdict, the 4 sites whose terms could not be read (left as they are), and two sites that now redirect elsewhere.
- Out of scope: terms that only limit copying to personal use (Raymond's call), and replacing the two moved sites.

Pull request: `fix(scraper): retire SuccessFactors sites whose terms forbid robots`.

## Impact

Scraper data and docs only: no code, no migration. A stack turns off the retired boards' schedules on its next round (`sync_catalog_diff`); postings already imported from them are not read again and age out of the two-week window. Catalog data, so no spec change.
