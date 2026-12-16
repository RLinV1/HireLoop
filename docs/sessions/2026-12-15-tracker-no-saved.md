# 2026-12-15: No Saved column in the Tracker

## What changed

- The Tracker's board, filter, stage menu, card steps and timeline have no
  Saved stage. Saved jobs show in In Progress. Home's Saved tile is now In
  Progress, and the landing page's pictures follow.
- Jobs in Auto Apply (queued or waiting on the user) show in In Progress too.
  They were only on the Auto Apply page before.

## Decisions

- The user asked for it: six columns were too many, and "saved should just go
  to in progress".
- Only the web app folds the stages (`applications/tracker-stage.ts`). The API
  keeps `saved`, `in_progress`, `queued` and `needs_you`, because the Save
  button, the queue and Remove need them. No migration.
- Remove works on saved and started jobs. A queued job leaves from the Auto
  Apply page, because the API refuses to unsave it.

## Left

- The Android app's Statistics still counts Saved on its own.
