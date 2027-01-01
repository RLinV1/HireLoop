# 2027-01-01: Several openings of one job are one card

- Issue #729. Some boards list one job many times, one posting per opening or office (Kong's four Account Development Representatives, Safelite, Penske, Farmers' agencies). The 2026-12-31 snapshot had 268 such pairs on one board (`app/scripts/measure_copies.py`, "one board"). The board copies pass (#722) leaves them apart on purpose.
- **Built:** `backend/app/queries/jobs/openings.py`. After GET /jobs and GET /jobs/recommended pick their page, one more query reads the other listed postings of the page's companies and titles under the same filters, and groups them by company, `board_copies.board_of`, and title and place by `same_job.norm`. Each grouped posting gets `openings` (newest first, at most 20: id, link, date, a short posting number) and `openings_total`.
- **Frontend:** `jobs/openings.ts` (pure, tested) draws one card for the first opening met across every loaded page; `jobs/openings-button.tsx` is the card's **4 Openings** badge, a popover whose rows open each opening's own page. Used by the feed list and its Suspense fallback, so /jobs, /search, Best Match and a company's page all get it.

**Decided:** grouping is in the drawing, not in the API's paging. GET /jobs still pages through postings and GET /jobs/count still counts them, so Load More's offset, the kept pages and "Show 128 jobs" mean what they did, and Apply, Save and Not Interested still act on one posting. An opening the person saved, applied to or skipped is left out of the API's list (same filters) and of the card's count in the browser; when it was the card's, the next loaded opening becomes the card. Best Match's kept list is copied before its page gets openings, so the kept list never holds a stale one.

**Not changed:** the rail beside a job's page still lists each opening, and Home, the phones' Swipe and the Android and iPhone apps are untouched (they read no GET /jobs). A posting's own page does not say it is one of several.

**Not checked here:** the backend and frontend suites run in CI only (no installs in this workspace). The new query was not timed on the live database; it is narrowed by company and lowered title, with a 2,000-row cap.

**Left:** if the extra query shows in Request metrics, an index on `lower(title)` or a stored group key would serve it.
