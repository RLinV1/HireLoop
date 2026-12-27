# 2026-12-27: Remove the old desktop app's routes

## What changed

- Removed the API routes for WorkIt's desktop app and the code only they used:
  its model calls and prompts, engine download, profile upload, bug reports,
  the extension's rules table and its anomaly report. Raymond asked for it.
- New stacks no longer make the `ApplyEngine` bucket.

## Kept, and why

- `/apply-app/sign-in`, `session`, `web-view-code` and `web-view-session`: the
  extension and the apps sign in through them.
- `/apply-app/answered` and `PATCH /apply-app/profile`: Application Info.
- `/extension/config` and `/admin/disabled-job-systems`: the queue obeys the
  switch that turns a hiring system off.
- The tables `model_usage`, `apply_reports`, `rules_tokens` and `rules_fetches`.
  Dropping them deletes data, so it needs its own migration and a decision.

## Still open

- `POST /job-system-requests` and the routes that write fill events and fill
  reports have no caller either. The admin pages read the last two.
