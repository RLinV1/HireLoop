## Why

CI failed twice around 23:57 UTC on 2026-12-17 and passed on later runs. `test_resume_reading_counts_the_log_for_admins_only` got `{'used': 0, 'cap': 100}` instead of `used: 7`, and `test_scrape_health_counts_boards_reads_and_failures_for_admins_only` got 0 failed reads instead of 2.

Both test files took `NOW` once, when pytest imported them. A worker can run the test minutes later. When that crosses midnight UTC, the test seeds "today" rows with the old day while the endpoint (which reads Python's clock, `datetime.datetime.now(datetime.UTC)`, not the database clock) counts the new day. The endpoints are correct.

## What Changes

- A `now` fixture in `backend/tests/conftest.py` returns the time when the test starts. With under two minutes left in the UTC day it waits until just after midnight first, so the seeded rows and the endpoint agree on the day.
- The two test files use it instead of module-level `NOW` and `EARLIER`.
- A test of the fixture's wait, with a fake clock at 23:59:30.
- A rule in `backend/CLAUDE.md`: never take "today" from a module-level now.

## Impact

- `backend/tests/` only. No production code, no migration, no behavior change.
- Other tests with a module-level now use fixed dates, or take no day from it.
