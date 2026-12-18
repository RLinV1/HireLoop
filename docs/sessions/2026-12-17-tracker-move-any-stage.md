# 2026-12-17: the Tracker moves a job to any stage

## What changed

- A card moves to any column of the board, In Progress included, by drop or by
  its stage menu (card, list row, application page, selection bar).
- No stage move asks first. Every move toasts "Moved to ..." with Undo (the
  existing toast). The confirmation dialogs, `undoStage` and `asksFirst` are
  gone.
- API: `PUT /applicants/{id}/applications/{job_id}/stage` takes `in_progress`
  from any stage. The rule lived in `StageChange` (schemas/tracker.py), which
  refused it with 422, and in `set_stage` (queries/tracker.py); the frontend
  drop rule was `moveOf` in `board-moves.ts`.

## Decisions

- Moving to In Progress changes only the stage. `applied_at`, the sent resume,
  saved answers and events stay, so Undo (back to Applied) keeps the first
  applied date. To stop the Applied button reading it as applied,
  `fetch_applied` (GET /jobs/{id}/applied) returns no date before applied.
  Applying again still dates the job now (`mark_applied`, unchanged).
- Undo goes to the stored stage (`undoStage`), not the board column. A move
  from a saved, queued or needs_you card has no Undo, since the API refuses
  those stages (an Undo to in_progress would drop a queued job from the
  extension's queue). Applies to the menu, the board and the bulk bar.

- The Tracker reads a sent date only from Applied on (`sentOn` in
  `applications/tracker-stage.ts`, used by `toApplication`), so a card moved
  back to In Progress shows "Added", not "Sent". `applied_at` stays stored.

## Open

- Backend database tests skip without Postgres; CI runs them.
- Android only counts stages (`StatsScreen.kt`); it has no move rule.

## Pick up

Spec delta: `openspec/changes/tracker-move-any-stage` (not archived yet).
