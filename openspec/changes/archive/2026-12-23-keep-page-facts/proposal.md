## Why

JazzHR, Jobvite, iCIMS, Rippling and BambooHR lists give no date. The stack
read the date on each posting's page and dropped it, so an old job showed for
14 days from its import. A posting whose list names no place also showed none.

The same write lost more: a board whose list carries no description was
imported with NULL over the description and facts phase 2 had read, each time
its list changed, and the page was never read again.

## What Changes

- An import with no description keeps the stored description and facts.
- A data migration (`b6e1f0a39c52`) marks the wiped postings dated inside the
  two-week window to be read again, at most 500 a cycle. An older posting's
  page is not read for this.
- Phase 2 reads the newest postings first, so the repair does not hold new ones
  back.
- A list location that names only a work style ("In-Office", "Hybrid") is no
  place: the work style is kept and the location is left to the page.
- A date after now is treated as no date.

- Phase 2 stores the page's posting date, and fills an empty location from the
  places the page states.
- An import that states no date or no location keeps the stored one.

The page's date only fills a missing one, so a date already stored never moves
when a page is read. An import that states a date still updates it.

A posting read again after the migration gets its date and places too. One that
kept its description is not read again, so it gets no date from its page: it is
dated by its import and leaves the Jobs page two weeks after it.

A description a list-style source removes altogether stays stored, since an
import cannot tell that from a list that carries none.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: a board posting keeps what its own page states.

## Impact

`backend/app/scraper/descriptions.py`, `worker.py`,
`backend/app/scripts/import_jobs.py`, one data-only migration. One page request
for each published board posting from the last two weeks with no description.
