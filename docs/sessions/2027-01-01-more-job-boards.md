# 2027-01-01: More job boards, and which hiring systems can be added

- Raymond asked for research on more job boards. The public lists' links that name no board were counted by hiring system (`scraper/docs/coverage.md`, "Checked 2027-01-01").
- **Added:** 10 SuccessFactors careers sites (Amtrak, BWXT, Black & Veatch, Bunge, Celestica, Dana, Hatch, Lincoln Electric, MIT Lincoln Laboratory, New York Power Authority). The reader already existed; their links carry no `ats=successfactors`, so discovery never found them.
- **Rejected for their terms:** Hubbell, Amrize, Charles River Laboratories, Leonardo DRS, Boston Scientific, McCormick (`discovery-review.json`, with the reason).
- **Other systems:** ADP, Paycom, Paycor, Dover and NEOGOV forbid scraping in their terms. Breezy's public `/json` list is the best next reader; Cornerstone, Avature and USAJOBS (a key per user) are possible. Filed as issues.

**Decided:** a site that lists nothing without a script (Skyworks, CRH, CNH and four more) is left out: the newer SuccessFactors site's list is under `/services/`, which robots.txt disallows.

**Not checked:** the cloud workspace could not reach these hosts, so the pages were read through a page reader, not the scraper. The first scrape after merge is the live read: a site whose rows the reader cannot parse fails with `Incomplete` and rests, with no posting changed.

**Left:** the terms of the 91 SuccessFactors sites already in `boards.csv` were not read.
