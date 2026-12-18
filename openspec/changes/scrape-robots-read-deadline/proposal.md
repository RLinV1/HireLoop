## Why

The Scrape jobs workflow was cancelled at its 60 minute limit on 2026-12-17 (22:18 UTC) and 2026-12-18 (05:39 UTC), so the job postings snapshot stopped refreshing. Before any board is read, the scraper read robots.txt for 183 hosts, one at a time. 176 of them are company careers sites on Jibe and SuccessFactors. When many stopped answering, that step took 51 minutes in the first run and more than an hour in the second; it normally takes about 33 seconds. The run's deadlines only start after it.

## What Changes

- A run reads each host's robots.txt when a worker first needs it, inside that hiring system's lane, where the run's deadlines apply. The backend worker already works this way.
- The logo step does the same.
- `scraper/CLAUDE.md` records the rule.

## Impact

`scraper/workit_scraper/__main__.py`, `logos.py` and the `polite.py` docstring. robots.txt is still read before any request to a host, once a run, and pacing is unchanged. No feed, schema or user-visible behavior changes.
