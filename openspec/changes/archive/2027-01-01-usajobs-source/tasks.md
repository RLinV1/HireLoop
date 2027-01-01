## 1. Scraper

- [x] 1.1 Read USAJOBS' API terms: public data may be reused; a key may not be shared
- [x] 1.2 `lists.parse_usajobs` and its paged read, behind robots.txt, with the key holder's email as User-Agent
- [x] 1.3 Tests with a fixture of the documented response shape (`tests/test_lists.py`, `tests/test_web.py`)

## 2. Backend, web and apps

- [x] 2.1 `usajobs_credentials`: the stack's own key, never on the live site
- [x] 2.2 `usajobs` as a source and job site; migration `f2d8b6a4c917`
- [x] 2.3 The shared contract and its copies (`node shared/sync.mjs`), the web's source options
- [x] 2.4 Tests: `test_usajobs_source.py`, `test_job_lists.py`, `test_scrape_health.py`, `job-source.test.ts`, parity cases

## 3. Docs

- [x] 3.1 `selfhost/NO-PHONE-HOME.md`, Compose, `.env.example`
- [x] 3.2 `docs/job-pipeline.md`, `docs/search.md`, `scraper/CLAUDE.md`, `backend/CLAUDE.md`, `scraper/docs/coverage.md`
- [x] 3.3 Session note in `docs/sessions/`
