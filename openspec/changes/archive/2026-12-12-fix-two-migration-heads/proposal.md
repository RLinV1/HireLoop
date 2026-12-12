# Proposal

## Why

PR #31 (`a7c3e9f1b250_job_postings_source`) and PR #32
(`b8d2f6a4c913_ai_settings_reading_model`) each added a migration off
`f2b7c4e9a1d6`. Main has two Alembic heads, so the stack's `migrate`
service (`alembic upgrade head`) fails with "Multiple head revisions", and
so does every database test.

## What Changes

- A merge revision (`5e92876f1097`) with both heads as parents. It changes no
  schema. Neither migration is re-parented, since a database may have applied
  one of them.
- `backend/tests/test_migration_heads.py` fails when Alembic has more than one
  head. It reads the migration files only, so it needs no database.
- `backend/alembic/CLAUDE.md` names the test.

Pull request: `fix(db): merge the two Alembic heads`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Schema tooling only.

## Impact

- `backend/alembic/versions/`, `backend/tests/`, `backend/alembic/CLAUDE.md`.
