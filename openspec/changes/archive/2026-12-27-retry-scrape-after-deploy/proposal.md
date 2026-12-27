## Why

A deploy that lands during a scraping round stops it before it gives back its
lock, which lasts up to 30 minutes. The restarted service found the lock taken,
read no board and waited three hours for its next round. It happened on the live
site on 2026-12-27: a day with many deploys read far fewer company job boards.

## What Changes

- A round that finds the lock taken is tried again after five minutes, not
  after the usual three hours. A first full read stays full.

## Capabilities

### New Capabilities

### Modified Capabilities
- `job-sources`: when a round that found the lock taken runs again.

## Impact

`backend/app/scripts/job_refresh.py` and its tests. No migration, no new setting.
