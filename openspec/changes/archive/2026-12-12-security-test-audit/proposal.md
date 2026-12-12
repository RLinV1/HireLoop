## Why

Raymond asked for an audit of HireLoop's security tests. The repo had a few
security checks spread across suites (site secrets, rate limits, the
extension's never-submit and no-remote rules) but no single list of what is
covered, and several areas had no test at all.

## What Changes

- `docs/security-audit.md`: what the security tests cover today, the gaps,
  and ranked findings.
- New tests for the clearest gaps: route authorization inventory, access
  token checks, SSRF guards on fetched URLs, connector OAuth redirects, LaTeX
  escaping, repo hygiene (no committed secrets), extension permissions and
  message senders, and the web app's security headers.
- Real gaps found today are kept as strict xfail (Python) or todo (Node)
  tests, so the suites stay green and each one flips when it is fixed.
- No application code changes. Fixes for the findings come in their own pull
  requests.

Pull request type: `test(security)`.

## Capabilities

### New Capabilities

None (`skip_specs: true`): tests and docs only, no change to how HireLoop
behaves.

### Modified Capabilities

None.

## Impact

`backend/tests/test_security_*.py`, `extension/test/security.test.js`,
`frontend/src/lib/security-config.test.ts`, `docs/security-audit.md`,
`CLAUDE.md`, `docs/sessions/`.
