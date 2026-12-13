# 2026-12-13: Read resume choices back in a fixed order

## What changed

- The backend test `test_a_choices_save_that_finds_no_row_is_refused_whole`
  failed on pull request #127 (a release-notes change) with the same choice
  rows in another order. `built_resumes._choices_of` ran its queries with no
  `ORDER BY`, so Postgres returned rows in storage order, which the refused
  save's rolled-back updates can move.
- `_choices_of` now orders entries, bullets and skills by resume, then by
  their own id.
- `backend/CLAUDE.md` (The database): a query whose rows reach a response or
  a comparison has an `ORDER BY`.

## Decisions

- Fixed the order in the service, not only in the test, so the choices API
  answers the same way every time.

## What is left

- Other unordered queries may have the same weakness; none is known to fail.
