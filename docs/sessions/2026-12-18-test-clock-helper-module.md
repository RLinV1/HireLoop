# 2026-12-18: test clock helper in its own module

## What changed

After #196 merged, the backend CI job on `main` failed with 1,134 errors, all "database workit_test_... does not exist". `tests/test_day_safe_now.py` imported `day_safe_now` from `tests.conftest`, which loaded conftest a second time. Its module code picks a random test database name and sets `DATABASE_URL`, so the second load pointed every later test at a database that was never created.

`day_safe_now` now lives in `backend/tests/clock.py`, which has no side effects. `conftest.py` and the test import it from there.

## Decisions

- A helper module beside the tests, not a guard in conftest against a second import: the rule "never import conftest" is simpler and is now in `backend/CLAUDE.md`.

## Left

- #196 merged before its CI finished, because `gh pr merge --auto` merges at once on this repository (no required checks). Wait for green before merging.

## How to pick up

Run `uv run pytest tests/test_day_safe_now.py tests/test_scrape_health.py tests/test_resume_reading_health.py` in `backend/` with the test Postgres running.
