## Why

JazzHR, Jobvite, iCIMS, Rippling and BambooHR lists give no date. The stack
read the date on each posting's page and dropped it, so an old job showed for
14 days from its import. A posting whose list names no place also showed none.

## What Changes

- Phase 2 stores the page's posting date, and fills an empty location from the
  places the page states.
- An import that states no date or no location keeps the stored one.

A page's date wins over the list's when phase 2 reads it: the only lists that
state a date and whose pages do too (Workday, Oracle, SuccessFactors) give a
rough one. A later import that states a date still updates it.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: a board posting keeps what its own page states.

## Impact

`backend/app/scraper/descriptions.py`, `worker.py`,
`backend/app/scripts/import_jobs.py`. No migration and no new request:
postings already described are not read again.
