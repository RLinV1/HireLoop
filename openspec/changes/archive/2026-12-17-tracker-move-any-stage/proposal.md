## Why

The Tracker's board refused a drop on In Progress ("A job can't move back to In
Progress"), the stage menu had no In Progress pick, and a move from an in
progress card asked first. The user wants a card to move to any stage, with no
confirmation.

## What Changes

- The API's stage route (`PUT /applicants/{id}/applications/{job_id}/stage`)
  takes `in_progress` from any stage. Only the stage changes: the applied
  date, sent resume, saved answers and events stay.
- The board takes a drop on every column, and the stage menu (card, list row,
  application page and selection bar) offers In Progress.
- A stage move never asks first. Every move toasts "Moved to ..." with Undo.
- `GET /jobs/{id}/applied` reads no applied date while the job is before
  applied, so the Applied button does not show a job moved back as applied.

## Impact

`backend/app/queries/tracker.py`, `queries/applications.py`,
`schemas/tracker.py`, `routers/tracker.py`; the Tracker's board, stage menu and
selection bar in `frontend/src/app/(seeker)/applications/`. No schema change.
The Android app only counts stages and has no move rule.
