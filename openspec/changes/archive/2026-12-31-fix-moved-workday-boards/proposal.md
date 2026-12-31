# Read Workday boards that moved or have a hyphen in their name

## Why

The Scrape jobs run of 2026-12-30 called 44 Workday boards "no such board", Dell, Comcast, Netflix and Kohl's among them. No job is read from them.

- 10 were never gone. Workday's address has a hyphen where the tenant's own name has an underscore (`sallie-mae`, `sallie_mae`), and the reader asked for the hyphen.
- 24 have a new board: 18 on another Workday data center, 3 on another hiring system and 3 already in the list at their new address.
- 10 have no new address HireLoop may read.

## What Changes

- The Workday reader asks for the tenant's own name.
- `boards.csv` gets 21 new addresses and loses the 24 old rows. The old ones are marked rejected in `discovery-review.json`, so discovery never proposes them again.
- `scraper/docs/workday.md` says how to find a board that moved.

## Impact

`scraper/` only. No migration and no new kind of request. The evidence for each board is in `docs/sessions/2026-12-31-moved-workday-boards.md`.
