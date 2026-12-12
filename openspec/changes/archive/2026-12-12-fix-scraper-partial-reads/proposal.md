## Why

A review of the job-board scraper found six places where a bad read passed as a good one, or two postings became one:

- SuccessFactors accepted a read that reached an empty page as whole, however far short of the count it was (25 of 938, or no row at all). Two such reads would close every posting it never served.
- Eightfold and SmartRecruiters raised `BoardNotFound` on a 404 (and Eightfold on a malformed answer) from a later page, which marks a live board missing. `scraper/CLAUDE.md` says only the first request may say a board does not exist. SmartRecruiters also accepted 0 postings under a count above 0, and took the count from each page instead of the first.
- `polite.Robots` lost a fractional `Crawl-delay` ("1.5"): urllib's parser reads digits only, so the origin was paced at the 0.1 s default.
- Eightfold's apply URL got a second `?` when the posting's `positionUrl` already had a query, as the test fixture's does (`/careers/job?domain=example.com&pid=10001`).
- JazzHR's location search ran into the next posting, so a posting with no location took the next one's.
- `shortlist.pick` grouped postings by apply URL, so every posting a board sent with no link, across companies, became one card.

## What Changes

- SuccessFactors allows a count to run over what the site serves by about 1 in 500 (at least 1), as Oracle does, and never accepts no rows under a count above 0.
- Eightfold and SmartRecruiters turn a later page's 404, or Eightfold's malformed `data`, into `Incomplete`. SmartRecruiters keeps the first page's count and treats any shortfall as `Incomplete`.
- `polite` reads `Crawl-delay` as seconds, fractions kept, for the robots.txt group that names our user agent, falling back to urllib's parser.
- Eightfold adds `domain=` to the apply URL only when it is missing, after `&` when the path has a query.
- JazzHR cuts the location window at the next posting's link.
- `pick` leaves out postings with no apply URL. The feed's `id` and the backend import both key on the URL, so grouping on another key would still merge them downstream.

## Impact

- `scraper/workit_scraper/providers/systems/successfactors.py`, `eightfold.py`, `smartrecruiters.py`, `jazzhr.py`, `scraper/workit_scraper/polite.py`, `scraper/workit_scraper/shortlist.py`.
- Tests in `scraper/tests/`: `test_more_providers.py`, `test_eightfold.py`, `test_smartrecruiters.py`, `test_providers.py`, `test_jazzhr.py`, `test_shortlist.py`.
- `scraper/CLAUDE.md`, `scraper/docs/providers.md`.
- Stored Eightfold postings get a new apply URL (one `?`) on their next read: the import closes the old link (reason `unknown`) and adds the new one, once.
