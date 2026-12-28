# The home run leaves out boards it just read

## Why

Once a run gives up on the Workday data centers that keep refusing it, it reaches the end of its list early and spends the time left reading boards it read minutes before. On 2026-12-27 two runs in a row read 280 boards, 257 of them different.

## What Changes

- `publish_from_home.py` leaves out boards read whole in the last 12 hours, through a new scraper option, `--not-read-for HOURS`.

## Impact

- `scraper/` only. The Scrape jobs workflow and each stack's own rounds do not use the option.
