# Verify Workday on the hosted scrapers

- The December 27 GitHub snapshot completed 48 Workday boards and deferred 1,640. Rate limits remained after the data center isolation fix. [Scheduled scrape](https://github.com/RLinV1/HireLoop/actions/runs/52181508761)
- The Workday-only workflow probe compares CXS and the public sitemaps on GitHub runners without publishing or writing the scraper cache. The same Python entry point runs in the live jobs container without connecting to its database.
- Sitemaps list a sample. The reader only keeps jobs with dates verified on the public page and cannot close a missing job. The full CXS path remains available.
- The detailed Tracker and role changes in issue #429 already shipped on main. [Issue #429](https://github.com/RLinV1/HireLoop/issues/429)

- The first read-only run found no recent jobs on its 12-board sample from either GitHub mode or from the Google Cloud sitemap probe. [GitHub probe](https://github.com/RLinV1/HireLoop/actions/runs/52203610022)
- The GitHub snapshot contained 214 recent Workday URLs. The live Google Cloud app served 553 Workday jobs, including 140 exact URLs found in that snapshot. [Live Workday count](https://api.gethireloop.me/jobs/count?job_site=workday)
