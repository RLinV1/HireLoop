## Why

Raymond asked for a full audit of the codebase. The audit found a set of bugs
and hardening gaps that are safe to fix without a product decision, among them
five open findings of the 2026-12-12 security-test audit.

## What Changes

- Extension: connecting checks a new server address before saving it; a
  non-applicant sign-in signs straight back out; a refused side panel open no
  longer rejects unhandled.
- Web app: baseline security headers on every page but `/app-session`
  (anti-framing, `nosniff`, referrer policy, no `X-Powered-By`); Gmail's finish
  route redirects to the browser's origin.
- API: the LaTeX escapes drop control characters; a bank link is printed as a
  link only for http, https and mailto; a DOCX that unpacks too big is not
  read; `POST /gmail/notify` has a daily cap; dead `record_failure` removed.
- Scraper: a broken logo answer or an out-of-range timestamp no longer fails a
  board or the logo step.
- Scout: an error event inside a stream ends the reply with an `error` event;
  a reply with no choices is an invalid reply.
- CI and docs: `release.yml` reads the tag through `env`; the AWS host README's
  SSM command sets the tier.
- `docs/audit-2026-12-13.md`: the findings, fixed and left.

## Capabilities

### New Capabilities

None (`skip_specs: true`): bug fixes and hardening. No capability's
requirements change.

### Modified Capabilities

None.

## Impact

`extension/src/background.js`, `frontend/next.config.ts`,
`frontend/src/app/(seeker)/settings/notifications/gmail-finish/route.ts`,
`backend/app/services/resume_render/`, `backend/app/services/text_extraction.py`,
`backend/app/routers/gmail.py`, `backend/app/services/daily_caps.py`,
`backend/app/config.py`, `backend/app/scraper/schedules.py`,
`scraper/workit_scraper/logos.py`, `scraper/workit_scraper/providers/fetch.py`,
`scout/workit_scout/llm.py`, `.github/workflows/release.yml`, tests and docs.
