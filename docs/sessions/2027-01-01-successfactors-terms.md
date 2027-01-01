# 2027-01-01: The terms of the SuccessFactors sites in boards.csv

- Issue #728: the 91 SuccessFactors careers sites in `boards.csv` had been added on robots.txt alone. Each one's linked terms were read through a page reader (the cloud workspace cannot reach these hosts directly).
- **Retired 15** whose terms forbid robots, spiders, scrapers or other automated access: Bausch Lomb, CMS Energy, CommScope, Entergy, Farmers Insurance, Halliburton, L3Harris, Lear, Mediaocean, Nucor, Qorvo, Sephora, United Launch Alliance, XPO and Altice USA. Rows deleted, each `rejected` in `scraper/discovery-review.json` with its reason; CMS Energy's row in `checked_websites.csv` went with it.
- **Kept 71**: 43 link no terms of use; 28 link terms that name no robots. Verdicts, site by site, are in `scraper/docs/coverage.md` ("Checked 2027-01-01").

**Decided:** only terms that forbid robots or automated access retire a board, as the issue asked. 24 of the kept sites allow copying only for personal, non-commercial use or not without permission. Whether that should retire a board too is Raymond's call, so none was retired for it.

**Left:**
- 4 sites' terms could not be read and are left as they are: Gulfstream, Huntington Ingalls, AMETEK and Lincoln Financial (their pages need a script, or refused the page reader). Read them from a normal browser; #728 stays open for them.
- Dover's careers site now redirects to Workday (`dover.wd103.myworkdayjobs.com/Dover`) and MANN+HUMMEL's to `careers.mann-hummel.com`. Both boards rest. Replace each row once the new site's terms and list are checked.

**How to pick up:** to retire another site, delete its row and add `"successfactors/<host>": {"decision": "rejected", "reason": ...}`; `test_repository_catalog_contains_no_rejected_boards` fails if a rejected row stays.
