# 2026-12-13: codebase audit

## What changed

- Raymond asked for a full audit of the codebase. The findings are in
  `docs/audit-2026-12-13.md`; this change fixes the ones that needed no
  decision, each with a test that fails on the old code.
- `docs/security-audit.md` findings 2 to 6 are fixed; finding 7 (no CI) was
  already closed by `ci.yml`.

## Decisions

- Open security findings that need a decision are kept off the public repo
  and given to Raymond directly.
- HSTS stays at the edge (Caddy), not in `next.config.ts`, so a plain-http
  local stack keeps working.
- `scrape-jobs.yml` keeps checkout's credentials: its `git fetch` of the
  snapshot branch uses them.
- Third-party actions are still pinned by tag: their commit SHAs could not be
  looked up from the audit's session.
- Auto Apply and landing page findings are left to the changes rewriting that
  code today.

## Checks

- Extension: `npm test` files that need no install pass (security 19 of 19),
  and `scripts/lint.mjs`.
- Scraper: full suite, 1191 passed. Backend: `test_security_latex.py` and
  `test_latex_escape.py` pass; `ruff` passes in backend, scraper and Scout.
- Backend database tests, Scout tests and frontend tests run in CI (they need
  the project's packages installed).
