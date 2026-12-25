# Amazon, ByteDance and Intuit job boards (2026-12-24)

## Changed

- Readers for amazon.jobs and TalentBrew (Intuit); ByteDance on TikTok's
  reader. Rows in `scraper/boards.csv`.
- TikTok and ByteDance postings are dated by `id >> 32`. Migration
  `d41a7c93e5b2` dates stored undated rows: the import never sends again a
  posting older than two weeks, so they would have looked new.
- ByteDance's Job Site is "company".
- Live reads: Amazon 695 postings (513 early career, 39 in the two week
  window), ByteDance 1,332 (408, 6), TikTok 3,540 (1,233, 53), Intuit 593
  (23 by title).

- After review: an empty Amazon or TalentBrew answer is `Incomplete`; Amazon
  names every location; a page's title is stored for `page_title` systems and a
  slug never replaces it. iCIMS rows already read keep their slug until
  `PAGE_VERSION` moves. Role tags still come from the list's title.

## Decided

- Amazon: only `business_category=studentprograms`.
- IBM (AWS WAF challenge), Infosys (403; no job list) and CGI (no posting
  date; 61 requests a read) are left out.

## Left

- Apply the migration: `docker compose -f selfhost/docker-compose.yml up -d`.
- If another branch adds a migration off `c8e2f4a7b915`, re-parent one.
- The migration was checked offline (`--sql`) only. Backend tests that need
  Postgres were not run.

## Pick up

`cd scraper && uvx pytest tests/test_company_boards.py`
