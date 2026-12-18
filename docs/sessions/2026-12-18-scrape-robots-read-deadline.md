# 2026-12-18: a slow careers site no longer stops the whole scrape

Branch `fix/scrape-robots-read-deadline`.

## What changed

- Two Scrape jobs runs in a row were cancelled at 60 minutes (2026-12-17 22:18 UTC and 2026-12-18 05:39 UTC). The last snapshot published is from 2026-12-17 13:46 UTC.
- Cause: the scraper read robots.txt for 183 hosts, one at a time, before its deadlines started. A good run took 33 seconds for this. The first cancelled run took 51 minutes, then skipped 65 Jibe boards as unreachable. The second never got past it.
- Now each robots.txt is read on first use, inside the lane that needs it. The logo step does the same.

## Decisions

- No new timeout or setting: the lanes already have deadlines, and the backend worker already reads robots.txt this way.

## Checked

- A live run on five boards: Greenhouse, BambooHR and SuccessFactors finished in about a second each while the two dead Jibe hosts took 45 seconds in their own lane.
- On Windows, `tests/test_lists.py` and `tests/test_sections_gold.py` need `PYTHONUTF8=1`: they read files in the system encoding. They failed without it before this change too.

## Left

- Why the Jibe hosts do not answer is unknown. Two of them (careers.aarp.org, careers.akima.com) did not answer from a home network on 2026-12-18 either, so it is not only GitHub's runners. 250 iCIMS boards were skipped in the same run. Boards that keep going unread rest and are tried again by themselves.
- The fix has not run on GitHub yet. After the merge, start Scrape jobs by hand and check that it publishes.

## Pick up

`uvx pytest` and `uvx ruff check .` in `scraper/`. Tests: `test_no_site_is_read_before_the_run_deadlines_start` in `tests/test_lanes.py` and `test_slow_sites_do_not_wait_for_each_other` in `tests/test_logos.py`.
