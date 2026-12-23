# Read Workday boards through the two-week window

## Why

The 2026-12-21 GitHub run read none of 1,650 Workday boards: 63 failed with a 429 and
1,583 were never reached, because each 429 held all of myworkdayjobs.com and the hold
doubled to a minute. The refusals are random, not caused by speed. Every read also
paged the whole board, though the Jobs page shows only two weeks.

## What Changes

- A Workday board is paged only until two pages in a row are wholly older than the
  window. Capped and very large boards are read the same way. "Posted 30+ Days Ago"
  is dated 30 days back.
- A Workday posting with no date, or older than the window at the board's last read,
  is never closed as gone, in the scraper or in the API's closure step.
- Workday is asked every half second. A refused request waits 1, 2, 4, 4, 4 s (or
  `Retry-After`) and is asked up to five more times; a board still refused is left for
  later with no failure recorded. After 25 refusals in a row the lane ends.
- The API's worker keeps each lane's time budget, and never stamps a description it
  was refused or did not ask for.

## What remains

- A Workday posting removed after it has left the window stays open in the tracker.
- A run reaches only part of Workday, so a posting appears or closes days late.
- A list that names oldest postings first would be cut short. None has been seen.

## Measured

One lane run of the final reader, live, 2026-12-22, the first 60 never-read Workday
boards, capped at 300 requests and 3 minutes:

| Boards read | Deferred | Failed | Gone | Skipped (robots.txt) |
|---|---|---|---|---|
| 21 | 6 | 28 (27 cut off by the request cap, 1 a 403) | 3 | 2 |

300 requests, 127 answered, 168 refused (56%), 157.5 s, 1,449 postings listed and 20
kept. No description page was read before the cap. Estimate from this: a 12-minute run
reaches roughly 100 to 160 of ~1,650 boards.

## Impact

- `scraper/` (Workday reader, fetch, pacing, store, closings), `backend/app/scraper/`.
