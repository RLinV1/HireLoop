# 2026-12-31: Every recent internship Jobright lists

Raymond asked to scrape every job type on jobright.ai/entry-level-jobs automatically, with direct links where possible.

## What was found

- The page's 20 job types are Airtable tables. Every Apply link seen goes to jobright.ai, none to an employer. Airtable's robots.txt disallows `/embed/` and `/shr`, so the scraper must not read them. They were sampled by hand in a browser.
- **Entry level:** 604 of 628 sampled jobs were already in the GitHub lists HireLoop reads. Jobright's own Public Sector table answers 404; its GitHub list works.
- **Internships** (intern-list.com): 100 of 508. The GitHub lists name only the newest 100 jobs of a field, and HireLoop closed what was pushed off.

## What changed

- `lists.read(since=...)` also reads the hourly versions of the 17 internship lists. `history_since` picks the last round less 6 hours, or 13 days while no more internships are stored than one read names.
- A Jobright internship closes only after 120 days, not for leaving its list.

## Measured (real lists, one run each)

- Internships from the last two weeks: 694 before, 1,064 after one everyday round, 8760 after the first fill.
- An everyday round takes 21 seconds and 169 requests more. The first fill makes 1689 requests in 203 seconds, once.
- Of 217 sampled internships first added in the last 12 days: 51 found before, 196 now.
- Skipping versions that share jobs was tried and dropped: at 10 shared jobs it lost up to a third of a list, because the lists are not strictly in order.

## Left

- Cybersecurity internships are the weakest (16 of 28): Jobright has no GitHub list for them, nor for Healthcare and Supply Chain, whose jobs mostly sit in the engineering list.
- The database tests were not run here (no Postgres on this PC); CI runs them.
- An internship Jobright took down stays open until it leaves the two-week page, since its list cannot say so.
- `api.github.com` allows 60 requests an hour without a key. A first fill uses 51, a round 17.
