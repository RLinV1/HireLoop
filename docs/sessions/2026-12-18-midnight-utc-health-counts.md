# 2026-12-18: Midnight UTC in the health tests

Branch `test/midnight-utc-health-counts`. OpenSpec change `midnight-utc-health-counts`.

## What changed

CI failed twice at 23:56-23:58 UTC on 2026-12-17 in
`test_resume_reading_health.py` and `test_scrape_health.py`. Both took `NOW`
at import. A test that ran after midnight seeded "today" rows on the old day
while the endpoint counted the new one.

- The endpoints are right: they read Python's clock
  (`datetime.datetime.now(datetime.UTC)`), not the database clock, and group
  by UTC day. No production change.
- New `now` fixture and `day_safe_now` in `backend/tests/conftest.py`. With
  under two minutes left in the UTC day it waits until just after midnight.
- Both files use `now`; `NOW` and `EARLIER` are gone. Helper time arguments
  are now required, so a forgotten one fails loudly.
- `tests/test_day_safe_now.py` covers the wait with a fake clock.
- Rule added to `backend/CLAUDE.md` (Tests).

## Other tests checked

Every other module-level `NOW` or `TODAY` in `backend/tests` is a fixed date
except `test_company_briefs.py` (`TODAY` from the clock). It passes the date
into `briefs.check` and builds `RECENT` 40 days back, so a midnight crossing
moves nothing.

## Left

Nothing. To pick up: use the `now` fixture in any new test that counts "today".
