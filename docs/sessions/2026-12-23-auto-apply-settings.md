# 2026-12-23: Auto Apply settings on the server

Raymond asked that Auto Apply submit the jobs he swipes right on, tick a form's accept-terms boxes with the choice on by default and set in the app, and that the website get the swipe deck as an experimental feature ticked on in Settings. This change is the server half: the extension, website and apps use it in the changes that follow.

## What changed

- `auto_apply_settings` (alembic `c8e2f4a7b915`, RLS on): `submit_for_me` and `tick_terms` default true, `swipe_deck` false. No row reads as those defaults, so nobody needs a backfill.
- `GET`/`PUT /applicants/{id}/auto-apply/settings` (`routers/auto_apply_settings.py`), owner only through `owned_applicant`. The body is the whole object, extra keys refused.
- `GET /autofill/me` returns the settings as `auto_apply`.
- The fill report takes `ticked`, the labels of the consent boxes the extension ticked. `queries.add_ticked` keeps them on `job_applications.ticked_consents` without repeats, at most 30 (a check constraint holds the same cap), and the applications list returns them.

## Checked

Ruff, 7 new Postgres tests (`tests/test_auto_apply_settings.py`), the backend suite, and the migration offline (`alembic upgrade b6e1f0a39c52:head --sql`).

## Open

- Submit for me defaults to on, from his "it should auto submit for u for these jobs". The extension only submits a queued job's form when nothing is left for him (no CAPTCHA, no account to make, no unanswered required field).
