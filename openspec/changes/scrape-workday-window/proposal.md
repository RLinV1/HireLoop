# Read Workday boards through the two-week window

## Why

The 2026-12-21 GitHub run read none of 1,650 Workday boards: 63 failed with a 429 and
1,583 were never reached, because each 429 held all of myworkdayjobs.com and the hold
doubled to a minute. The refusals are random, not caused by speed. Every read also
paged the whole board, though the Jobs page shows only two weeks.

## What Changes

- A Workday board is paged only until a page, after the first, is wholly older than the
  window. Capped and very large boards are read the same way.
- A Workday posting older than the window is filtered out, never closed as gone, in the
  scraper and in the API's closure step.
- Workday is asked every half second. A refused request waits 1, 2, 4 s (or
  `Retry-After`) and is asked up to three more times. After 25 refusals in a row the
  lane ends and its other boards wait for the next run.

## Measured

The real reader, live, 2026-12-22, same boards in the same order, stopped at 18
requests each (the task's cap of 60 live requests left room for no more, so this is
not the full 12-board, one-minute comparison), at least 1 s apart:

| | Boards read | Requests | Refused | Seconds |
|---|---|---|---|---|
| Before | 1 | 18 | 10 | 28.7 |
| After | 2 | 18 | 9 | 26.6 |

Before, `eversource` (209 postings) failed on its 429s. After, it was read through the
window: 120 postings. The "after" run held the whole host for each refusal; the code
now waits for the refused request only, which was not measured live.

## Impact

- `scraper/` (Workday reader, fetch, pacing, store, closings), `backend/app/scraper/`.
