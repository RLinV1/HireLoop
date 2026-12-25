# Follow a company (issue #326)

## What changed

Follow / Following on company cards and pages, a `?followed=1` filter, and a
notice step in the `jobs` service (`backend/app/services/company_follows.py`).
Migration `a9c4e2f7b1d8` (`company_follows`, after `d3a7f5c1e842`).

## Decisions

- New = seen after the follow, not dated before it, and no copy that predates
  the follow or was told. Rules in `backend/CLAUDE.md`.
- Only told jobs are recorded, so late facts are rechecked (and a preference
  change can tell jobs posted since the follow).
- A review changed: the record of jobs, undated jobs, copies, the button after
  Back, and the copy check's speed (18.4 s to 0.13 s).
- Email goes the job alert's way (SES, the New Matches switch), not Gmail.

## Left

- Apply the migration (the `migrate` service). Rebase `down_revision` if
  another migration lands first.
- Database tests run on GitHub only. The pages were not tried in a browser.
- The apps were not checked for parity.

## Pick up

`backend/tests/test_company_follows.py`, `openspec/specs/company-directory`.
