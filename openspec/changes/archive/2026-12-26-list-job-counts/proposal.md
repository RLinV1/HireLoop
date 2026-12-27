## Why

Scrape Health shows how many company job boards were read, but nothing about
the jobs that come from Simplify's and Jobright's public lists. With Workday at
0 boards read, an admin could not see that jobs still arrive another way.

## What Changes

- `GET /admin/scrape-health` answers `lists`: the open jobs from each public list.
- Scrape Health gets a Jobs from Public Lists card with both counts.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: admins see how many open jobs each public list gave.

## Impact

`backend/app/queries/scrape_health.py`, its router, and
`frontend/src/app/admin/scrape-health/`. No database change.
