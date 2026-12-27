## Why

Workday refuses many requests from cloud servers. HireLoop kept one count of refusals
for all of Workday, so 25 in a row from its busiest data centers ended the round for
every data center, including those that answer.

## What Changes

- Refusals are counted per Workday data center. One that refuses 25 requests in a row
  is left for the next run, and the others are still read.
- The pace, waits and time budget do not change, and a refusal is still never gone round.

## Impact

`scraper/workit_scraper/providers/fetch.py` and its callers in the scraper and the
backend worker. No database or API change.
