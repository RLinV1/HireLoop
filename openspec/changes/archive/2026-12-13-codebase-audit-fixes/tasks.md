## 1. Audit

- [x] 1.1 Read the extension, API, web app, scraper, Scout, infrastructure and CI
- [x] 1.2 Write the findings in `docs/audit-2026-12-13.md`; mark fixed findings in `docs/security-audit.md`

## 2. Fixes, each with a test that fails on the old code

- [x] 2.1 Extension: check the server before saving it; sign out a non-applicant; catch a refused side panel open
- [x] 2.2 Web app: security headers; Gmail finish redirect origin
- [x] 2.3 API: LaTeX control characters, link schemes, DOCX size, Gmail notice cap, dead code
- [x] 2.4 Scraper: broken logo answers, out-of-range timestamps
- [x] 2.5 Scout: error events in a stream, replies with no choices
- [x] 2.6 CI: release tag through `env`; AWS host README tier

## 3. Docs

- [x] 3.1 Nearest `CLAUDE.md` and docs for each rule
- [x] 3.2 Session note in `docs/sessions/`
