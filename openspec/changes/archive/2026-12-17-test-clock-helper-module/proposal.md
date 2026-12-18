## Why

`tests/test_day_safe_now.py` imported `day_safe_now` from `tests.conftest`. Loading conftest a second time ran its module code again: it picked a new random test database name and pointed `DATABASE_URL` at it, a database nobody created. On CI every database test after that failed with "database does not exist" (1,134 errors on `main` after #196).

## What Changes

- `day_safe_now` moves to `backend/tests/clock.py`, a module with no side effects; `conftest.py` and the test import it from there.
- `backend/CLAUDE.md` records the rule: never import `tests/conftest.py` from a test.

## Impact

Backend tests only. No production code, schema or behavior changes.
