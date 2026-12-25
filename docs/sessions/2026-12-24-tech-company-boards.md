# Amazon, ByteDance, Intuit and CGI job boards (2026-12-24)

## Changed

- Readers for amazon.jobs, TalentBrew (Intuit) and Njoyn (CGI); ByteDance on
  TikTok's reader. Rows in `scraper/boards.csv`.
- One live read each: Amazon 695 postings (513 early career, 39 in the two week
  window), ByteDance 1,332 (408), Intuit 593 (23 by title), CGI 3,023 (72 by
  title). ByteDance and CGI give no date, so all their kept postings count as
  recent.

## Decided

- Amazon: only `business_category=studentprograms`. Early-career roles filed
  elsewhere are missed.
- IBM (AWS WAF challenge; API host's robots.txt redirects) and Infosys (403; no
  job list on the landing page) are left out.
- New systems fold to the "company" Job Site.

## Left

- CGI costs 61 requests of about 375 KB a read. Narrowing it needs a form POST,
  which `web.post` (JSON only) does not send.
- Backend tests were not run.

## Pick up

`cd scraper && uvx pytest tests/test_company_boards.py`
