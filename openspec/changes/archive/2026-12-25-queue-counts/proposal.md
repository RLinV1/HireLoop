## Why

The desktop tray needs two numbers, but the website loaded every queued application with its job posting to count them, and so did the sidebar (#358).

## What Changes

- `GET /applicants/{id}/applications/counts` answers `queued` and `needs_you`, counted in the database.
- `GET /api/auto-apply-counts` and the sidebar's Auto Apply number read it. What the tray gets is unchanged.

## Impact

- `backend/` and `frontend/`. No migration.
