# scraper

Reads early-career job postings from company job boards (Greenhouse, Lever,
Ashby, Workable, Recruitee, BambooHR, Rippling, iCIMS, Workday, Oracle, TikTok,
Jibe, SuccessFactors and more) for HireLoop. It needs Python 3.12+ and nothing
else: standard library only. The feed keeps only postings from the last two
weeks (`shortlist.RECENT_DAYS`), dated by the employer's date or, with none,
by when the scraper first saw them.

```sh
cd scraper
python3 -m workit_scraper              # scrape live; writes jobs.json, feed.json, closings.json, metrics.json, internships.html
python3 -m workit_scraper --offline    # no network; re-render from the last live run
uvx pytest                             # tests
```

Workday refuses most cloud servers, so you can read it from home. This reads only the
Workday and iCIMS boards, then pushes their jobs to the `home-postings` branch, which the
next Scrape jobs run adds to the snapshot. It needs push access to the repo.

```sh
python publish_from_home.py            # --no-push reads without sending
```

In the self-hosted stack the backend's `jobs` service runs the same readers
(`python -m app.scripts.job_refresh`; `python -m app.scripts.scrape_worker`
runs one round by hand) and writes to the database. A fresh stack fills its
Jobs page from the job postings snapshot on its own.
`python -m app.scripts.import_jobs` loads a feed by hand; the first such
import after the two-week window came in closes most older postings, so run
it with `--allow-mass-close`.

Board slugs live in `boards.csv`. Postings are read from the employer's own
board, except the ones the backend's `jobs` service takes from Simplify's,
SpeedyApply's, coawp's, CareerKernel's and Jobright's lists, and USAJOBS with a stack's own key (`lists.py`). Design and rules: [`CLAUDE.md`](CLAUDE.md).
