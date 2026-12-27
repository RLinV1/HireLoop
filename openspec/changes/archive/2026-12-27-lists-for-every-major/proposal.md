## Why

HireLoop is for every major, but it read only the software part of Simplify's and
Jobright's public lists (RLinV1/HireLoop#429, part 1). Workday also refuses most
requests from cloud servers, so many employers' jobs reached the live site only
through those lists.

## What Changes

- Every category of Simplify's lists is read, not only Software.
- Jobright's 34 lists are read, one for each field and level, not only the two
  software ones.
- Only jobs from the last two weeks are added, the window the Jobs page shows. A
  job already stored stays until its list drops it.
- A posting whose title is not in English is left out, from boards and lists.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: the public lists cover every field, and old jobs are not added.

## Impact

`scraper/workit_scraper/lists.py` and `backend/app/scraper/lists.py`. A round reads 36
public files from GitHub instead of 4. No database change. `JOBS_LISTS=0` still turns
it off.
