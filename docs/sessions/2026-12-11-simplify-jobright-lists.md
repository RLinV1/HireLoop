# 2026-12-11: Simplify and Jobright software postings on the Jobs page

## What changed

- **New list step in every `jobs` round** (`backend/app/scraper/lists.py`,
  reader `scraper/workit_scraper/lists.py`). After the board cycle it reads:
  - Simplify: `SimplifyJobs/New-Grad-Positions` and
    `SimplifyJobs/Summer2027-Internships`, `.github/scripts/listings.json`
    (Software category, active, visible, posted in the last 120 days).
  - Jobright: `jobright-ai/2026-Software-Engineer-New-Grad` and
    `jobright-ai/2026-Software-Engineer-Internship`, the README table (last 7
    days only, as Jobright publishes).
- **`job_postings.source`** (`simplify`, `jobright` or NULL), migration
  `a7c3e9f1b250`. `JobListing.source` carries it to the API; the job's page says
  "Found on Simplify's public list" and, for Jobright, that Apply Now opens
  Jobright's page.
- `import_feed`'s close step skips jobs with a source; a board import that finds
  the same link sets the source back to NULL (source is a feed column).
- `JOBS_LISTS` (default 1) in `selfhost/.env.example` and the Compose `jobs`
  service; `selfhost/NO-PHONE-HOME.md` lists raw.githubusercontent.com and
  jobright.ai links.

## Measured

On the bundled `data/feed.json` (1,096 jobs) plus a live read on 2026-12-11:
2,802 listed, 189 duplicates of board jobs, 2,613 added (1,976 Simplify,
637 Jobright). A second round changed nothing. Of Simplify's recent software
postings, about 40% are on company sites or boards not in `boards.csv`, which
board reads alone never reach.

## Decisions

- Postings, not just discovery. The lists already fed discovery (boards to
  review), but the user wanted the postings themselves. A board's own copy still
  wins, so descriptions and closing stay the employer's wherever we read the
  board.
- Jobright's job pages sit behind a JavaScript bot check, so its employer link
  can't be read; the jobright.ai link is kept and auto apply already treats
  jobright.ai as a job board (`app/auto_apply/hosts.py`), never filling there.
- Neither repo has a license file; nothing from them is committed except two
  trimmed test fixtures of a few rows (facts: titles, links, places).

## What is left

- Jobright's and Simplify's internship repos are renamed by season; update
  `SIMPLIFY` and `JOBRIGHT` in `scraper/workit_scraper/lists.py`.
- List postings have no description, so matching, Tailor and keywords have only
  the title. Reading the description from the employer's page for supported
  hiring systems would fix it.
- Jobright also has other fields (data, product); only software is read.
- The job card itself doesn't show the source yet, only the job's page.
