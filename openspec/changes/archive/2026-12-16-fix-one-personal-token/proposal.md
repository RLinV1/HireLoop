## Why

A student holds at most one personal Claude token: making a new one revokes the old. Two tokens made at the same moment (two popups, or a double click) each revoked only what existed before both started, so both stayed live. The very first pair also both tried to add the personal client's row, and one failed with a 500. Found in the 2026-12-16 audit.

## What Changes

- `personal.make` locks the applicant's row before it revokes and saves, so a second token waits for the first and then revokes it.
- The personal client's row is added with `ON CONFLICT DO NOTHING`, so the first pair no longer fails on its key.

## Impact

- `backend/app/connector/personal.py`; two tests in `tests/test_hireloop_mcp.py`. No migration.
