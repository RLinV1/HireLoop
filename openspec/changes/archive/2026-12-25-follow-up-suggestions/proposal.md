## Why

HireLoop never told a user that an application had gone quiet. A follow-up existed only when the user added one by hand (#328).

## What Changes

- Home and the Tracker suggest a follow-up for an application with no news, one at a time: Add Follow-Up, Write Note or Dismiss.
- Settings > Notifications sets the number of days, or turns it off.

## Impact

- `backend/` and `frontend/`.
- Migration `e5a1c7d3b896` adds a column to `job_applications` and one to `applicant_profiles`. It must be applied before the deploy.
