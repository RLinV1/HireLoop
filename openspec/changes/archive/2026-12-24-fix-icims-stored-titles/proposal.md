## Why

iCIMS lists name a job only by its URL's slug. Pages read before the stack stored the page's title are not read again, so their cards keep the slug, and role tags came from the slug too.

## What Changes

- A data migration has recent iCIMS postings with a lowercase title read once more.
- Role tags are computed from the page's title when one is stored.
- A page read that gives no description no longer wipes a stored one.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: stored slug titles are replaced, and tags follow the stored title.

## Impact

`backend/app/scraper/descriptions.py`, `backend/app/scripts/import_jobs.py`, one data migration, `scraper/docs/providers.md`.
