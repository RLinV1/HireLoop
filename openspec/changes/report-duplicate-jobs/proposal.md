## Why

The rules that find copies of one job miss some, such as one posting listed under two company names. People see both, and admins had no way to join them.

## What Changes

- A job seeker reports a job as a duplicate from its menu and picks the other copies.
- Admins get a notification, and the Admin page has a Duplicates tab where they choose which job to keep.
- The other copies are deleted for everyone, and everyone's applications move to the kept job.
- An admin can restore a deleted copy for 90 days.
- An admin can also merge jobs picked in the Tracker.

## Capabilities

### New Capabilities

- `duplicate-jobs`: reports of duplicate jobs, and how admins merge and restore them.

### Modified Capabilities

- `tracker-board`: admins merge picked jobs.

## Impact

- Migration `a4e8c1d7b265`: a column on `job_postings` and four tables.
- New routes `/jobs/{id}/duplicates` and `/admin/duplicates`.
- Imports and lists skip a job deleted as a duplicate.
