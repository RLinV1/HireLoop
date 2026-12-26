## Why

The Admin page shows who signed up but not whether anyone is using HireLoop.

## What Changes

- The Admin page shows six totals above its tabs: online now, active today, new users, forms filled, applications sent and jobs in progress.
- New `GET /admin/activity`, for admins.
- New column `applicant_profiles.last_seen_at` (migration `e4a9c2f7b135`), noted at most once a minute per account.

## Capabilities

### New Capabilities

### Modified Capabilities

- `admin-accounts`: admins see activity totals.

## Impact

Backend sign-in dependency, one migration, the Admin page. Company accounts are not counted as online or active.
