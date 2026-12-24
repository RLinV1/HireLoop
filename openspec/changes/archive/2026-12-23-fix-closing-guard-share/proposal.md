## Why

The scraper's surge guard should refuse to close more than half of the open
scraped jobs at once. It refused every close on a stack with more than 20: the
log said "refusing to close 38 of 17613". The query compared with
`:share * total`, so Postgres read the 0.5 as a whole number, 0. Jobs a company
took down stayed on the Jobs page.

## What Changes

- The share is cast to a decimal, so the guard compares with half the jobs.
- A test closes 3 of 30 jobs. The tests before it covered only a refused
  close and stacks of 20 jobs or fewer.

## Impact

`backend/app/scraper/closures.py`. The next round closes the jobs it was
refusing.
