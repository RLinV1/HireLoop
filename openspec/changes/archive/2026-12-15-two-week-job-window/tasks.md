## 1. Scraper

- [x] 1.1 `shortlist.recent`: posted_at, else first_seen_at, else recent; 14 days back from the run
- [x] 1.2 The feed and the page reads leave older postings out; closings file them as `filtered_out`

## 2. Backend

- [x] 2.1 The board worker keeps only postings its list dates inside the window
- [x] 2.2 The Jobs page list, count, Best match, Home and facets keep to the window; jobs read by id do not
- [x] 2.3 `posted_within` takes 1 to 14 days; facets count 1, 3, 7 and 14
- [x] 2.4 `check_feed` counts only the last snapshot's still-recent postings

## 3. Frontend

- [x] 3.1 Date Posted: Past 24 Hours, Past 3 Days, Past Week, Past 2 Weeks
- [x] 3.2 Home's month and season tiles link to the two week list

## 4. Checks

- [x] 4.1 Scraper tests (`uvx pytest`), backend tests against Postgres, frontend filter tests
- [x] 4.2 Docs: `scraper/CLAUDE.md`, `docs/job-pipeline.md`, session note
