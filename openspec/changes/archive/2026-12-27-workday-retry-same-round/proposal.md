# Ask refused Workday boards again in the same round

## Why

Workday turns the live site's server away in spells that last minutes. The scraper dropped every board that refused until the next round, three hours later, so one bad spell cost the whole round. Raymond asked for a second try (2026-12-28).

## What Changes

- Boards that refuse are kept, and asked again after 3 minutes, up to three more times.
- Everything stays inside the 12 minutes a round already gives Workday, at the same pace, with the same stop after 25 refusals in a row from one data center.

## Impact

- `backend/app/scraper/worker.py`, `scraper/docs/workday.md`
