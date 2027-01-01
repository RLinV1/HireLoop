## Why

Some boards list one job many times, one posting per opening or office: Kong listed four identical Account Development Representative postings, and Safelite, Penske and Farmers' agencies list dozens. The 2026-12-31 snapshot had 268 pairs of one board's postings with the same title and place text (`app/scripts/measure_copies.py`, "one board"). Each is a real posting, so the board copies pass leaves them apart, but the Jobs page showed a card for every one (#729).

## What Changes

- GET /jobs and GET /jobs/recommended name, on each posting that is one of several openings of one job, every opening listed under the same filters: same company, same board, same title and same place text. Each opening carries its id, link, date and a short posting number.
- The Jobs page, /search, Best Match and a company's page draw one card for the first opening they meet, with "4 Openings" by its age. It opens the openings, each with its date and number, and each opens its own page, where Apply, Save and Not Interested act on that one posting.
- The postings stay separate rows. The API still pages and counts postings, so Load More and "Show 128 jobs" are unchanged.

## Impact

Backend: `app/queries/jobs/openings.py`, two fields on `JobListing` (`openings`, `openings_total`), both routes. Frontend: `jobs/openings.ts`, `jobs/openings-button.tsx`, the feed list, its fallback and the card. No migration. The phones' Swipe, the rail beside a job's page and Home are unchanged.
