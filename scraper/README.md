# scraper

Reads early-career job postings from company job boards (Greenhouse, Lever,
Ashby, Workable, Recruitee, BambooHR, Rippling, iCIMS, Workday, Oracle, TikTok,
Jibe, SuccessFactors and more) for HireLoop. It needs Python 3.12+ and nothing
else: standard library only.

```sh
cd scraper
python3 -m workit_scraper              # scrape live; writes feed.json, metrics.json, internships.html
python3 -m workit_scraper --offline    # no network; re-render from the last live run
uvx pytest                             # tests
```

In the self-hosted stack the backend runs the same readers
(`python -m app.scripts.scrape_worker`) and writes to the database. A fresh
install loads a bundled feed with `python -m app.scripts.import_jobs`.

Board slugs live in `boards.csv`. Postings are always read from the employer's own
board. Design and rules: [`CLAUDE.md`](CLAUDE.md).
