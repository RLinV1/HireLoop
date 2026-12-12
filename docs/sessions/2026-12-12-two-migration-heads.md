# 2026-12-12: two Alembic heads on main

## What changed

- PRs #31 (`a7c3e9f1b250`) and #32 (`b8d2f6a4c913`) both branched off
  `f2b7c4e9a1d6`, so main had two heads and `alembic upgrade head` (the
  stack's `migrate` service, every database test) failed.
- Added merge revision `5e92876f1097` (no schema change) and
  `backend/tests/test_migration_heads.py`, which needs no database.

## Decisions

- Merge revision, not a re-parent: a database may already have applied either
  migration (`backend/alembic/CLAUDE.md`).

## Left

- There is no backend CI workflow, so the new test only helps when someone
  runs `uv run pytest`. A small workflow running it would catch the next one.

## Pick up

`cd backend && uv run alembic heads` must print one line.
