## Why

JazzHR, Jobvite, iCIMS, Rippling and BambooHR lists give no date. The stack
read the date on each posting's page and dropped it, so an old job showed for
14 days from its import. A posting whose list names no place also showed none.

## What Changes

- Phase 2 stores the page's posting date, and fills an empty location from the
  places the page states.
- An import that states no date or no location keeps the stored one.

The page's date only fills a missing one, so a date already stored never moves
when a page is read. An import that states a date still updates it.

A posting already described is not read again, so it gets no date from its page
unless `PAGE_VERSION` rises or its `job_sources.description_version` is cleared.
Until then it is dated by its import and leaves the Jobs page two weeks after it.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: a board posting keeps what its own page states.

## Impact

`backend/app/scraper/descriptions.py`, `worker.py`,
`backend/app/scripts/import_jobs.py`. No migration and no new request:
postings already described are not read again.
