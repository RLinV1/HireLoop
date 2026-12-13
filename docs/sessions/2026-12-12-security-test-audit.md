# 2026-12-12: security test audit

## What changed

- `docs/security-audit.md` lists the security tests HireLoop has, the gaps,
  and ranked findings.
- New tests: `backend/tests/test_security_*.py` (routes, tokens, SSRF,
  connector OAuth, LaTeX, repo hygiene), `extension/test/security.test.js`,
  `frontend/src/lib/security-config.test.ts`.
- Findings that are real today are strict xfail (Python) or todo (Node)
  tests. No application code changed.

## Decisions

- Tests only in this change. Each finding gets its own fix pull request, so
  the fixes stay small and reviewable, and the auto-apply and theme work in
  flight is not touched.
- Strict xfail: a fix makes the test pass, strict xfail then fails the run,
  and whoever fixed it removes the marker.

## What is left

- Fix the two Medium findings: DNS rebinding in company logo fetches
  (reuse `page_fetch.py`'s pinned address) and the missing anti-framing
  header in `frontend/next.config.ts`.
- The route, token, SSRF and connector OAuth tests were written but not run
  in the session (they need the backend venv and Postgres). They run in CI
  once the CI workflow from the AWS deploy change lands.

## How to pick up

Read `docs/security-audit.md`, then the xfail reasons in
`backend/tests/test_security_*.py`.
