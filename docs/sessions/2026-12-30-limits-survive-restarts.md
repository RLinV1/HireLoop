# 2026-12-30: Limits that survive a restart

Issue 587. `services/shared_limit.py` keeps each try as a row in `limited_tries`.

- One method counts and refuses (`begin`), under an advisory lock for the key, so no caller can check and count apart.
- A refused try is not counted, as before.
- The key is a SHA-256 hash, so the table holds no email or address.
- Tests with no database skip the limits (`_no_limits_without_a_database` in `conftest.py`); the ones about limits use the database.
- The waitlist and the connector's sign-up keep the in-memory limiter: they guard forms, not passwords.

Left: other open pull requests add migrations after the same one. After one merges, point the next one's `down_revision` at it.
