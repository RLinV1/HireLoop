# 2026-12-17: Auto Apply opens the iCIMS form of careers-site postings

Branch `feat/apply-through-icims-form`.

## What changed

- Many employers list their iCIMS jobs on their own careers site (Jibe,
  addresses with `?icims=1`). Auto Apply refused them: about 2,821 of the
  roughly 4,460 refused postings in the test stack, from 83 companies. The
  site's own job list names the direct iCIMS form
  (`https://<tenant>.icims.com/jobs/<id>/login`), which the scraper dropped.
- The Jibe reader keeps it as `form_url` (`providers/systems/jibe.py`): an
  https `icims.com` form only, never an `internal-` employee site. `Job`,
  `Role` and the feed carry it.
- The import stores it in the new nullable column `job_postings.form_url`.
  Migration `a4d8f1c6e2b7` adds the column and a partial index, and clears
  the Jibe boards' fingerprints so their next read fills the column. The
  stack's `migrate` service applies it; nobody ran it by hand.
- `FORM_URL` in `backend/app/queries/jobs/filters.py` uses `form_url` when
  its host is a supported hiring system.
- `posting_for_page` in `backend/app/queries/autofill.py` matches a page on
  that form (with or without `/login`) to its posting, so the extension's
  resume and ATS score lookup works there.
- `apply_url` does not change, so no posting or application is duplicated.
- Docs: `scraper/docs/providers.md` (its Jibe line said the postings carry
  the icims.com form as `apply_url`; now it is `form_url`),
  `docs/job-pipeline.md`, `docs/job_posting.md`, `scraper/CLAUDE.md`,
  `backend/CLAUDE.md`.

## Checked live

24 companies' form links: 23 opened their iCIMS application step with the
email filled in, 1 redirected to the company's job list. The steps after that
email step were not tested. The careers pages themselves answer 403 to the
test browser, with or without `?icims=1`.

## Decisions

- A separate column, not a new `apply_url`: `apply_url` is the unique match
  key, and changing it would duplicate postings and applications.
- Only a supported hiring system's host is used, so a stray address in a
  list never becomes a form Auto Apply opens.

## Left

- The application steps after the email step on these iCIMS forms.
- Only Jibe lists name a form this way so far.

## Pick up

Scraper: `uvx pytest` in `scraper/`. Backend: the tests named in the change's
`tasks.md`, with `uv run` in `backend/`. Never run `alembic upgrade` yourself.

A review found that saving or tracking a job from its iCIMS form added a second
posting. Every lookup by link now also reads `form_url`
(`services/autofill.named_form_links`). The migration also clears
`fingerprint_until`, so no Jibe board waits up to a day for its links.
