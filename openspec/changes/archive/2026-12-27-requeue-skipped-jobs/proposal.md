# A skipped job can be queued again

## Why

Removing a started job from Up Next marks it skipped. Its card then showed a dead "Skipped" button for good, so the user could never auto apply to it.

## What Changes

- A skipped job's card shows Auto Apply, and pressing it queues the job.
- Batches and Swipe still leave skipped jobs out.

## Impact

- `backend/app/auto_apply/queries.py`, `frontend/src/app/(seeker)/auto-apply/auto-apply-button.tsx`. No migration.
