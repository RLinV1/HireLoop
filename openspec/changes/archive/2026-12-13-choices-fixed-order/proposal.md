## Why

The backend test `test_a_choices_save_that_finds_no_row_is_refused_whole` failed now and then in CI (it failed on pull request #127, which changes no backend code). It reads a built resume's choices, makes a save that is refused, and reads them again. The two reads held the same rows in a different order, because `built_resumes._choices_of` ran its three queries with no `ORDER BY` and Postgres returned the rows in storage order, which the refused save's rolled-back updates can change.

## What Changes

- `_choices_of` orders its entry, bullet and skill rows by key (resume, then entry, bullet or skill id), so the same choices always read back in the same order.
- `backend/CLAUDE.md` (The database) records the rule: a query whose rows reach a response or a comparison has an `ORDER BY`.

No behavior a user sees changes (`skip_specs`).

## Impact

- `backend/app/services/built_resumes.py`, `backend/CLAUDE.md`, a session note.
