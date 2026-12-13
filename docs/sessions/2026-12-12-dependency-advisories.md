# 2026-12-12: dependency advisories

## What changed

- `pip-audit` found 65 advisories in the backend lock. Raised pillow to
  13.0.0 and pypdf to 6.21.4, plus certifi, dnspython and opentelemetry-api.
  The new lock audits clean.
- Extension: `playwright-core` 1.57.0 to 1.66.0 (dev only, in range).

## Decisions

- pypdf stays below 7: 6.21.4 fixes every advisory, and 7.0 is a major
  release nobody has checked against the resume reader yet.
- Next.js 16.3.3 has critical advisories, including unauthenticated remote
  code execution; its upgrade is its own pull request so the two lockfile
  changes don't collide. The frontend lock is not touched here.

## Checked

- Backend: 3,486 passed, 142 skipped (the Tectonic tests; its bundle host was
  out of reach) against `pgvector/pgvector:pg15` on port 54330.
- Extension: `npm test` 118 passed. Scraper 1,163 and scout 73 passed (no
  change there).

## Left

- After the Next.js upgrade lands: in-range frontend updates (`npm update`)
  and `npm audit fix` for the dev-only `source-map-js` advisory.
- Majors left alone: pypdf 7, SQLAlchemy 2.1, FastAPI 0.168, eslint 10,
  TypeScript 7, motion 15, pdfjs-dist 6, jsdom 31.
