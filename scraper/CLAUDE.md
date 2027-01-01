# CLAUDE.md — scraper

The job-board scraper: the design and the rules for changing it. Repo-wide
rules are in `../CLAUDE.md`. `README.md` is only how to run it by hand.

The scraper is the standard-library Python package `workit_scraper` (it keeps
its upstream name). It reads company job boards, keeps early-career job
postings, reads each posting's facts and hands the result to the backend.

## How scraping runs in HireLoop

Scraping runs inside the user's own stack. The one outside run is the Scrape
jobs workflow (below), which only refreshes the repo's snapshot. Two entry
points share the same readers and rules:

- **The backend worker** (`backend/app/scraper/worker.py`, started by
  `backend/app/scripts/scrape_worker.py`) is the normal path. It installs this
  package as a library (`workit-scraper`, `[tool.uv.sources]` in
  `backend/pyproject.toml`), reads boards through `asyncio.to_thread`, keeps its
  state in Postgres (`scraper_schedules`, `scraper_tasks`, `job_sources`) and
  publishes straight to `job_postings` through `import_feed`. A cycle lease
  stops two workers from running at once. In the stack:
  `docker compose -f selfhost/docker-compose.yml exec api .venv/bin/python -m app.scripts.scrape_worker`
  (`--dry-run`, `--full`, `--workers N`).
- **The CLI** (`python3 -m workit_scraper`) writes `jobs.json` (its memory),
  `feed.json` and `metrics.json`. `backend/app/scripts/import_jobs.py` loads the
  feed. Use it for development and offline work. A fresh install is seeded by
  `backend/app/scraper/snapshot.py`, which loads the snapshot workflow's
  `feed.json.gz` (below), or the image's older `data/feed.json` when that
  cannot be fetched.

The scraper package starts nothing itself. The stack's `jobs` service
(`selfhost/docker-compose.yml`, `backend/app/scripts/job_refresh.py`) runs the
backend's worker cycle, which uses this package as a library, when the stack
starts and every `JOBS_REFRESH_HOURS` after. Requests carry `web.USER_AGENT` (`hireloop-scraper/0.1`). Any model
step is a local Ollama, never a hosted API. `scheduling.RUN_EVERY` (three
hours) must match `JOBS_REFRESH_HOURS`: a much faster timer only wastes
requests, because boards rest between reads, and a slower one leaves quiet
boards unread. The hourly small round between them reads only boards with a
posting from the last three days and never writes a board's read times,
failures or rests (`docs/job-pipeline.md`, "The small round, every hour"): a
board read more often must not close its jobs or rest sooner. A change to a provider reader's
signature breaks the worker, so change both together.

## Commands

```sh
cd scraper
python3 -m workit_scraper              # scrape, then write the page, feed.json and metrics.json
python3 -m workit_scraper --full       # the same, quiet boards included
python3 -m workit_scraper --offline    # no network; rewrite outputs from jobs.json
python3 publish_from_home.py           # Workday and iCIMS only, then push to home-postings (--no-push)
python3 build_boards.py                # legacy local import of curated lists; review the diff
python3 discover_boards.py ...         # find candidate boards (docs/discovery.md)
python3 label_headings.py              # label headings no rule names (local Ollama)
uvx pytest                             # the tests
```

Run a live scrape unbuffered, or the log stays empty until the run ends:
`python3 -u -m workit_scraper --full > scrape.log 2>&1`. A full run takes about
10 to 15 minutes. `--offline` re-renders in seconds but finds no new facts.

## How it fits together

```
boards.csv ─▶ __main__ ─▶ polite.Robots ─▶ providers.PROVIDERS ─▶ store.update ─▶ jobs.json
                                                                                   │
                           report.write_html ◀─ shortlist.pick ◀─ Store.is_listed ◀┘
                           feed.write ◀────────────┘  (feed.json ─▶ import ─▶ Postgres)
```

Each module's docstring says which stage it owns. Every network read goes
through `web.get` (Workday's and TikTok's use `web.post`) behind
`polite.Robots`. Greenhouse, Lever, Ashby, Workable, Recruitee, BambooHR and
Pinpoint return a whole board in one request. Workday, Oracle, TikTok (ByteDance
too), Jibe, SmartRecruiters, SuccessFactors, Eightfold, Jobvite and Amazon
page (`Provider.paged`).
So do Phenom and BrassRing, whose lists are a POST and whose pages share one
cookie session (`web.cookie_opener`): without it a paged read missed postings.
JazzHR, iCIMS, TalentBrew and DirectApply list in one HTML page or sitemap. JazzHR,
Jobvite, iCIMS, TalentBrew and DirectApply need each kept posting's page. A Jobvite board page shows at most 20 postings of a
category, so its search links ("Show More", matched by address) are read too: reading the first page alone
passed as whole and lost most of some boards. Quirks per system: `docs/providers.md`, `docs/workday.md`.

## Standard library only

`dependencies = []` in `pyproject.toml` is load-bearing. `python3 -m
workit_scraper` must work on a fresh clone with no install step. pytest and
ruff run as one-off tools (`uvx pytest`, `uvx ruff`), so nothing in
`workit_scraper/` may import either.

## Adding a provider

Read the hiring system's `robots.txt` before writing anything. **Every read
honours robots.txt; no provider may skip the check** (the `skip_robots` flag
was removed). SmartRecruiters' API disallows all bots, so its boards are
skipped with reason "robots.txt". The check matches rules as RFC 9309 says
(`docs/coverage.md`, "How robots.txt is matched"): try a new system's
list address with `polite.Robots` before writing its reader.

**Everything the scraper knows about a hiring system is one `Provider` in
`providers.PROVIDERS`**, keyed by its `ats`. When this lived in eight tables
across four files, a provider missing from one failed silently (a missed `.eu.`
dropped 26 companies). Each hiring system is one module in
`providers/systems/`: its reader, its page reader if it has one, and its
`PROVIDER` record. `providers/__init__.py` registers it. Shared parts: `model`,
`fetch`, `text` and `registry`.

- **Readers call the request helpers through the module**
  (`fetch._get_json(...)`), never a name imported from it. A test swaps
  `providers.fetch._get_json` once for every reader.
- **`PROVIDERS` is made empty in `registry` and filled by `__init__`**, or the
  imports loop. Tests swap an entry with the `swap_provider` fixture.

A new system also needs its key in `backend/app/services/job_sites.py` and
its name in `frontend/src/lib/job-source.ts`: the Jobs page's Job Site
(`../docs/search.md`). `backend/tests/test_job_sites.py` fails without the key.

Steps:

1. A reader taking `(token, company)` and returning `list[Job]`. One that makes
   more than one request per board sets `paged`, takes `pace` and calls it
   before each request after the first.
2. Its `Provider`: `listing_url` (the reader and the robots check both read it),
   `read`, and `apply_link`, or none of its boards ever reaches `boards.csv`.
   `providers/urls.py`'s `board_keys` matches `apply_link` on host and path
   only. A Jibe posting keeps its careers-site link as `apply_url` and the
   iCIMS form its list names as `form_url` (https `icims.com`, never an
   `internal-` site); the form never goes in `apply_url`, so no posting is
   duplicated. A pattern that reads the query (Jibe's `icims=1`, SuccessFactors'
   `ats=successfactors`) joins `WHOLE_LINK`. Then, as needed:
   - the list leaves out the description or a fact: `job_url` and a
     `describe_<ats>`;
   - robots.txt must allow another URL first: `careers_site`;
   - each company is its own subdomain: `subdomains` (one shared pace), and
     `case_blind` if its paths are;
   - boards cannot all be read in one run: `budget_s`;
   - its subdomains need a slower pace, or refuse requests at random: `delay_s`,
     `refusal_waits`, `refusal_limit` (Workday);
   - the list names a job only by its URL: `page_title` (iCIMS);
   - the list dates a job only roughly: `page_date` (Workday, Oracle);
   - the token's case matters: `keeps_case` (Oracle);
   - a square logo on the board page: `logo_page`, `logo_pattern`, and the image
     host in `frontend/next.config.ts` (see Logos).
3. Its name and domain in `hiringSystems` in
   `frontend/src/app/(landing)/data.ts`, which must match `PROVIDERS`.

Each reader's test is built from real responses, trimmed (recorded responses in
`tests/fixtures/providers/`).

### Reader rules that cost something once

- **A 404 means the board does not exist; a 200 with an empty list means a real
  board with nothing open.** Raise `BoardNotFound` for the first, return `[]`
  for the second. Collapsing them turns a typo into "this company stopped
  hiring". Only a board's first request can say it does not exist: a paged
  reader turns a 404 or a malformed answer on a later page into `Incomplete`,
  never `BoardNotFound` (that marks a live board missing and closes its postings
  after two runs).
- **The first page's count decides what a whole read is.** A read with no
  posting under a count above 0 is never whole, and one short of its count is
  `Incomplete`.
  Where a system's count can run over what it serves (Oracle, SuccessFactors),
  allow about 1 in 500 of the count, at least 1, and no more: an open-ended
  allowance let SuccessFactors pass 25 of 938, or none, as whole.
- **Providers disagree about types.** Lever sends `createdAt` as an int in some
  records and a string in others. Normalise dates through `_iso()`. A time with
  no zone is UTC. A timestamp out of range is no date, never a failed board.
- **A broken answer is a board to try next run, never a crashed cycle.** The
  logo step treats an answer that isn't the JSON it expects, and a dropped
  connection, as unreachable.
- **A location that is only a work model is not a place.** Greenhouse has no
  work-model field, and some companies name every location "In-Office".
  The Jobs API drops such a stored location too (`queries/jobs/listings.py`):
  the import keeps an old `location_raw` when a new read names none.
  `Job.places` takes the city from the posting page's `offices`. Two cards that
  look identical are usually this, not a dedupe bug: `pick` keys on the apply
  URL on purpose. A posting with no apply URL is left out of `pick`: `""` merged
  every such posting, across companies, into one card, and the feed and the
  import know a posting only by its URL.
- **A Workday job on two careers sites is one role** (`shortlist.pick` merges the
  same company, tenant and requisition number). Only Workday. `docs/workday.md`.
  The stack's worker imports each board on its own, so there the backend's
  `board_copies.py` joins such copies, and a job on two of a company's boards, after
  the round (`../docs/job-pipeline.md`).
- **The company name comes from `boards.csv`**, not the provider. Greenhouse's
  `company_name` carries internal labels that split one company into several.

## A posting's own page is read once, and only for kept postings

A posting's own text is one value, `providers.Page`: the description (kept
sections, cut to `DESCRIPTION_CHARS`), the card's `details.Facts`, and where it
helps, offices and a requisition number. Lever, Ashby and Recruitee send it with
the list. The other systems do not (`Provider.job_url`): Greenhouse's
`content=true` would send hundreds of megabytes a run to describe the few
percent kept. So `__main__.with_page` reads each *kept* posting's page once,
through the same robots and pacing.

- **A list that sends descriptions builds a `Page` only for a posting the
  shortlist may keep** (`shortlist.may_keep`). `may_keep` must never be False
  for a posting `classify_with_description` keeps, or that posting is lost with
  no error (`TestMayKeep`). `text` reads it as `shortlist.may_keep`, never
  `from shortlist import may_keep`, or the imports loop.
- **A job kept for another reason still needs its `Page`.** The backend keeps a
  posting Jobright named under a title the shortlist drops, and reads its board's
  list again with `providers.parsing_titles` (`backend/app/scraper/descriptions.py`).
  Without it about 425 TikTok, Ashby and Lever jobs had no description (2026-12-27).
- **Match an element by its attribute, never by its whole opening tag**
  (`text._element`): SuccessFactors sites put `xml:lang` before `itemprop`, and 548
  jobs read as empty with no error. The backend now logs "Read no description on N
  <system> pages"; a system named there round after round has changed its pages.
- **Build a page fixture from the page's own bytes, tags included.** DirectApply
  writes `type='application/ld+json'` in single quotes. A fixture retyped with
  double quotes passed while every live page read as empty; `_ld_posting` takes both.
- **An employer's sitemap is one pattern on `talentbrew._sitemap_jobs`** (groups
  `path`, `title`, `place`). Its URLs must name the place, or no Jobright job can
  match it. Read the site's terms as well as its robots.txt first
  (`docs/coverage.md`, "Employers' own sitemaps").
- **A fact only the list states rides on the `Job` to the page read** (Rippling's
  and Oracle's work model on `Job.work_style`).
- **The store carries a `Page` forward whole** (`job.page or old.page`), and
  `posted_at` the same way. Workday and Oracle are the reverse
  (`Provider.page_date`): the page's exact date wins over a bare list date.
- **Never carry a page for a provider whose list sends descriptions.** A posting
  kept on "0-1 years" would stay on the Jobs page after the employer asked for
  "5+". Only its date is carried.
- **Bump `providers.PAGE_VERSION`** whenever a `Page` starts holding something
  new or a fact's pattern changes, or stored postings never get it.
- **Changing `DESCRIPTION_CHARS` does not re-cut stored descriptions**: clear
  them in `jobs.json` so the next run fetches them again.

## Card facts and description sections

- **Card facts** (pay, job type, work style, start term, years, visa
  sponsorship) come from the provider's own field, else the description by
  `details.py`, else stay null ("not listed"). Read `docs/card-facts.md` before
  changing `details.py`, a fact rule in `shortlist.py` or sponsorship.
  - Facts are read from the *whole* description before it is cut. So
    `--offline` finds no new facts: a pattern change needs a live run and a
    `PAGE_VERSION` bump.
  - Only two facts are inferred, each by a measured rule: work style and job
    type. An internship's job type is never inferred; the feed writes every
    internship as `internship` with the level `student`.
  - Every case in `tests/test_details.py` was seen in a real posting, except
    `TestConstructedGuards`.
  - Measure a pattern change on the whole feed: read every changed value, not
    only newly filled ones.
  - `sponsorship`'s four values are part of the feed's contract with
    `backend/app/schemas/jobs.py`.
- **Description sections.** A stored description is its kept sections under
  fixed headings: `sections.split` reads headings, `kept` keeps the intro,
  Overview, Responsibilities, Requirements, Preferred Qualifications, Pay and
  Details, then the extras (Benefits, How to Apply, About the Company). Only
  legal notices are dropped. Read `docs/sections.md` before changing a pattern,
  a rule or `KEPT`.
  - **`KEPT`'s headings are part of the feed's contract.** The backend's
    `job_text` finds what matching reads by those exact lines; matching,
    keywords and Tailor stop at the extras (`job_part`). Add a heading to `KEPT`
    and to the backend's `_OTHER_HEADINGS` in the same change, and rename one on
    both sides together.
  - **A short line that names a section is not always a heading** (list items
    such as "Commuter benefits"). A heading of the open section, or one straight
    after a heading, is content.
  - **Hiding job text is worse than misfiling it.** One unnamed heading after
    "About Us" once hid a whole job from search, matching, Scout and Tailor.
    A description that keeps under a tenth of its text is kept whole.
  - **`learned_headings.json`** holds labels a model gave once
    (`label_headings.py`, a local Ollama model only, `qwen3.5:4b` by default). It is a
    committed file, never a call during a scrape. Patterns always win, and a
    learned label never sends job text where it should not go. After new
    labels: review the diff, score the gold set, bump `PAGE_VERSION`.
  - **Score changes on the gold set** (`tests/test_sections_gold.py`): its
    floors only go up and its ceilings only come down.

## Filter changes need a real title

**English titles only, for now** (Raymond's call, 2026-12-27): `in_english` drops a title
with a letter from another script or a word in `_NOT_ENGLISH`, for boards here and on each
stack's worker, and for the public lists. An accent alone is no sign ("Nestlé"), nor is
Germany's "(m/w/d)".

`shortlist.py` is where a bug is most silent: a loose pattern fills the Jobs page
with senior roles, a tight one empties it, and both look like a working
scraper. Every string in `tests/test_shortlist.py` was seen on a live board; add
cases the same way, including ones that must be rejected.

- **The stage decides what is kept; the field only files it.** An early-career
  title in any field is kept, because HireLoop serves people of every major. A
  title naming no field, or a trade, operator, medical or hotel job
  (`OUTSIDE_FIELDS`), is `other`. A title with no stage word is also kept when
  its description states 0 or 1 years of experience, and a level-one title
  ("Software Engineer I", `LEVEL_ONE`) unless its description asks for more
  (`classify_with_description`). Read `docs/categories.md` before changing a
  category, specialty, the stage or their order.
- **`engineer` alone is not a signal.** "Engineer Summer Intern" can be civil or
  software; both are `other`, never `engineering`.
- `\bintern\b` must not fire on "Internal Applications". `SENIOR` beats the
  stage: "Junior/Senior or Staff Software Engineer" is not a new-grad role.
- **Categories** are `CATEGORIES` (first match wins; the order is the
  decision), up to two a role, plus specialties.
- **A new role key is a change to `Tag` alone.** The backend ignores the feed's
  `roles` and tags each job from its title with its own `job_roles` list
  (`docs/search.md`). The categories decide only what this scraper keeps.

## Time and closing rules

- **`first_seen_at` is written once.** `store.update()` carries it forward; only
  `last_seen_at` moves. `posted_at` is the employer's claim and can be
  re-stamped; our own observation cannot.
- **A list date that means "last edited" keeps the earliest seen**
  (`Provider.first_date`: BrassRing, Phenom), or an edit makes an old posting new.
- **"New today"** (`Store.is_new`): first seen in the 24 hours up to the scrape,
  on a board already read before. A posting found on a board's first read is
  never new. Keep that over "new since the last run".
- **Repost**: `shortlist._is_repost` flags a posting whose `posted_at` is more
  than 7 days after `first_seen_at`. It rides into `feed.json` only.
- **Only the last two weeks** (`shortlist.recent`, `RECENT_DAYS` 14, which
  `backend/app/scraper/constants.py` matches): a posting is dated by its
  `posted_at`, else its `first_seen_at`, and one with neither counts as just
  found. Anything older stays in `jobs.json` but leaves `feed.json`, gets no
  page read, and is closed as `filtered_out`. The window counts back from the
  run's `scraped_at`, not the clock. Workday's "Posted 30+ Days Ago" is dated
  30 days back, so it is outside the window.
- **A Workday read covers the two-week window, not the whole board**
  (`providers.workday`, `docs/workday.md`). A posting that left the window, or has
  no date, is filtered out or left open, never "gone" (`feed.closings`,
  `Store.missed_once`, the API's `closures.py`).
- **A posting closes only after two complete reads of its board in a row
  without it** (`Store.is_listed`, `BoardReads.last_read_at`,
  `prior_read_at`). A timeout, a partial read, or a board seen twice in one run
  is no evidence. One bad answer (a hiring system mid-outage answering an empty
  list) once closed a whole board.
- **A surge counts as no read**: when `SURGE` (3) or more known boards in one
  lane list nothing, and more of them than list something, those reads count as
  none (`__main__.scrape`).
- **A board holding a posting missed once is read first** in its lane's next run
  (`Store.missed_once`, `Store.to_read`).
- **"No such board" twice in a row, on a board we hold postings from, counts as
  a complete read with nothing open** (a 404, Workday's 422, BambooHR's redirect
  home). The first answer only sets `missing_at`. A lane where `SURGE` or more
  known boards answer so closes none.
- `store.load` drops fields it does not know (`_known`), so reverting to older
  code still loads a newer store.

## Politeness is ours to enforce

Every request goes through `web.get`, behind `polite.Robots`.

- `Robots` reads each origin's robots.txt once, on first use (paced). A 4xx
  means no rules; a 5xx, a 429 **or an unreachable robots.txt** means complete
  disallow for the run. `read_board` names the two apart: "robots.txt" is the
  site's own no, "unreachable" a site that could not be asked (`Robots.unread`).
  One label for both made iCIMS's outage look like 317 refusals. Workday's 429
  is asked again, then the board is deferred (`docs/workday.md`).
- **A run never gives `Robots` a list of hosts to read up front.** Those reads
  go one at a time, before any deadline starts. On 2026-12-17 and 2026-12-18
  the Jibe careers sites stopped answering the snapshot workflow: 183 hosts
  took 51 minutes, then over an hour, and both runs were cancelled with
  nothing published. Read inside its lane, a dead host holds one worker.
- A host with case-blind paths has its robots.txt read case-blind too
  (`polite.FOLD_CASE`, Workday).
- `Robots.pace()` paces **every** origin: a published `Crawl-delay`, else
  `DEFAULT_DELAY_S`. `polite._Rules` reads the delay of the group that names us
  as seconds, fractions kept: urllib's parser takes digits only, so
  `Crawl-delay: 1.5` read as none and the origin ran at the default. A provider with a host per company is paced as one host
  (`polite.SHARED_PACE`).
- **A Crawl-delay over `polite.MAX_CRAWL_DELAY_S` (60 s) skips the origin for
  the run** (`allows` says no, reason "robots.txt"), never reads it faster than
  asked. A pace is a sleep that holds a worker and the origin's lock, and no
  run deadline can cut a sleep short: an unbounded `Crawl-delay: 86400` would
  hold a lane for a day. `pace` also never sleeps past the ceiling, as a
  backstop for a caller that paces without asking `allows`.
- `Robots(get=...)` reads robots.txt through another fetcher with `web.get`'s
  shape. The API's logo reader passes one that connects only to the address it
  checked (`backend/app/services/company_logos.py`), so the robots.txt read is
  pinned like the logo read.
- **A 429 holds the whole host** (`fetch._hold`): every request waits for
  `Retry-After`, else `HOLD_FIRST` (1 s), doubling to `HOLD_LONGEST` (a
  minute). The request that got it is retried once. A 5xx holds no one.
- **Workday's 429s are random**, so only the refused request waits (1, 2, 4, 4,
  4 s; the host only for a `Retry-After`). A board still refused is deferred, and
  25 refusals in a row from one data center end that data center's boards for the run (`fetch.given_up`). A deferred
  board records no failure, so none rests for it. A new run must call `fetch.reset_refusals`. A hold that doubled
  to a minute read no Workday board at all on 2026-12-21 (`docs/workday.md`).
- `web.get` and `web.post` refuse a cross-origin redirect.
- **On Windows, expired roots are left out** (`web._context`), or every Workday board
  fails its certificate check and reads as "robots.txt". Never turn the check off.
- **Speed comes from lanes and quiet boards, never from less pacing.** One lane
  per provider, so a slow Lever never blocks Greenhouse. More workers in a lane
  are no fix by themselves: compare a lane's requests a second with its pace
  first.
- **Quiet boards rest**: a board that never had a kept posting is read one run in
  `QUIET_EVERY`, staggered by key over the run slot (`RUN_EVERY`), and always
  after `QUIET_LONGEST`. Stagger by run slot, never by day. `--full` reads them
  all.
- **A board whose kept postings have not changed rests** (`store.fingerprint`):
  a CRC32 of the sorted `external_id`s of kept postings; 4 hours after the first
  unchanged read, doubling to 24 hours. Only a board with a kept posting ever
  rests this way.
- **A board that keeps going unread rests** (`Store.health`, `store.rest_for`):
  after `REST_AFTER` (3) unread runs, 6 hours, doubling to a day. One complete
  read ends it. **Never rest a board for good**: a site that blocked us or a
  board that came back must be found again by itself. Even `--full` skips a
  resting board.
- **A lane can have a time budget** (`Provider.budget_s`; Workday, Oracle,
  Jibe and Eightfold, 12 minutes). A budget does not cut a board short, so a lane whose boards
  can be huge also needs a size cap (`WORKDAY_MAX`, `JIBE_MAX`, Oracle's),
  raising `TooLarge` after the first page (Workday: only once a read reaches the
  size cap without leaving the two-week window).
- **Three deadlines make a run end and save** (`PAGES_UNTIL_S` 20 min,
  `BOARDS_UNTIL_S` 30 min, `READS_UNTIL_S` 40 min). After them no page, board or
  further page is asked for; the rest is left for the next run. A cancelled run
  saves no store, so a run that cannot finish repeats itself forever. A reader
  that pages must call `pace` before each page, or no deadline can stop it.
  Keep the deadlines plus the import well under any timeout a runner imposes.

## The snapshot workflow

`.github/workflows/scrape-jobs.yml` (Raymond asked for it on 2026-12-12,
reversing "no GitHub Actions job") runs the CLI every 6 hours on GitHub
Actions and publishes its `feed.json`, gzipped, as `feed.json.gz` on the
`job-postings` branch: one commit, force-pushed each run. That snapshot fills a fresh stack's Jobs page before its own first scrape
(`backend/app/scraper/snapshot.py`, `docs/job-pipeline.md`).

- **`jobs.json` lives in the Actions cache**, restored by prefix and saved
  under each run's id. It is never committed: a lost cache only makes the next
  run count nothing as new.
- **The feed is checked before it lands** (`backend/app/scripts/check_feed.py`):
  it must parse as `schemas/jobs.py` rows and keep at least half the last
  published postings that are still inside the two week window (or undated):
  postings that aged out are left out on purpose and are no loss. A broken scrape (a network outage, a robots.txt that would not
  load) otherwise replaces the snapshot with nothing. Run it by hand with
  `allow_drop` when the drop is real.
- **Jobs read at home join after the check** (`publish_from_home.py`, the
  `home-postings` branch, `backend/app/scripts/merge_feed.py`). Never push them to
  `job-postings`: the next run replaces it. A broken file is skipped, never fatal.
- **Every 6 hours, not 3.** A 6-hour run lands on 3-hour slots 0, 2, 1, so
  every quiet board is still read in turn (`QUIET_EVERY` 3). A run count that
  is a multiple of `QUIET_EVERY` slots (9 hours) would read a third of the
  quiet boards only through `QUIET_LONGEST`.
- **Never on `main`.** The first run (2026-12-12) landed it on `main` as
  `backend/data/feed.json` through a pull request: the full feed was 88 MB
  (18,604 roles), near GitHub's 100 MB file limit, every clone and image
  carried it, and the bot's pull request ran the OpenSpec and Versions checks,
  which failed once its branch was deleted on merge. A one-commit branch keeps
  no history, needs no pull request (`main`'s ruleset requires one; other
  branches have none), starts no workflow (a push with the workflow's token
  never does) and is never released. Gzipped it is 19 MB.
- **The snapshot has a size cap** (`backend/app/scripts/trim_feed.py`, 40 MB
  gzipped; GitHub warns at 50 MB and refuses 100 MB). Over it, the oldest
  postings go first: the feed is written newest first, so the cut is a prefix.
  Postings with no date sort last and go before any dated one. The cap only
  trims the snapshot; each stack's own scrape is not limited.
- `backend/data/feed.json` on `main` is the image's fallback copy: the
  newest 1,500 dated postings of the 2026-12-15 snapshot (posted 2026-12-09
  to 2026-12-15). It ages out of the two week window like any posting, so a
  stack seeded from it shows fewer jobs each day until its own scrape lands;
  refresh it the same way (newest dated postings from the snapshot; no
  undated ones, which a stack dates by its own import and would show as new
  however old they are) when it has aged out.
  `tests/test_role_resolver.py` reads a fixed list of titles, not this file.
- The lists (`lists.py`) are not in the snapshot; each stack reads them.

## `boards.csv` is a seed, not a conclusion

Discovery proposes candidate boards from public lists and other sources. A
complete provider read shows a board is live; it does not prove the source named
the right company. A wrong name (a careers page, an agency, a parent company)
would reach job cards with no one looking. So **review every proposed row before
you keep it**, by hand. Postings themselves are always read from the employer.

HireLoop is for full-time jobs and internships (Raymond's call, 2026-12-31).
Never add a board of gig work, such as freelance AI training or paid studies.
An AI company's board of its own staff jobs is fine.

- **A board on a provider's second host is still its board.** Greenhouse's EU
  boards (`job-boards.eu.greenhouse.io`) and Lever's (`jobs.eu.lever.co`, a token
  `eu/{slug}`). A pattern that misses says nothing, so check the links no
  pattern takes when a list changes.
- **Each source prints its yield, and unread links print by cause**. A source
  whose links name no board gets a `!` line.
- **`--resolve` finds boards behind short links and careers pages, each proved**:
  by where a short link leads, by the Greenhouse board that holds a `?gh_jid=`
  number, by the iCIMS tenant whose sitemap lists it. Never a guess.
- **The internship lists are renamed each season**; update `SOURCES` or a list
  that starts a new repo goes unread.
- **To retire a board, delete its row and add `"ats/token": {"decision":
  "rejected"}` to `discovery-review.json`** in the same change. Deleting the row
  alone is not enough: discovery would propose it again. Dead boards rest by
  themselves, but retire one whose company has another board: an unread board
  holds back the employer links of that company's Jobright jobs. For one that
  moved, replace its row once the new board is proved the company's
  (`docs/workday.md`, "A board that is gone has usually moved").
- **A SuccessFactors careers site on a company's own host is added by hand**: its
  links carry no `ats=successfactors`, so discovery never proposes it. Add one only
  when its search page lists rows or tiles ("Results 1 – 25 of N", "Showing 1 to
  25 of N Jobs"; the newer site that lists by script reads from `/services/`, which robots.txt disallows) and the
  terms it links allow robots. A site whose terms forbid them is `rejected` with
  its reason (`docs/coverage.md`, "Checked 2027-01-01").
- `discovery-review.md` is generated from that ledger; never hand-edit it.

How to run discovery by hand, and its rules: `docs/discovery.md`.

**Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's lists are also read as postings** (`lists.py`),
by the backend's `jobs` service only, for postings on company sites and
boards not in this catalog. That is the one exception to "postings are read
from the employer": those postings carry the list's facts, with the description
read from the posting's own page where its hiring system allows it (never Jobright's),
and a board's copy always wins (`backend/app/scraper/lists.py`). Jobright's
links are jobright.ai pages that show the employer's link only when signed in
(checked 2026-12-31): never request one. The backend
swaps in the employer's link when the company's own board lists the job. The
first 8 hex digits of a Jobright job id are the time it was first added; it
lists old jobs again as new, so the earlier of that and the listed day is the
date.
Its repos are named `2026-...` and renamed some seasons; update `SIMPLIFY`,
`SPEEDYAPPLY`, `COAWP`, `CAREERKERNEL` and `JOBRIGHT` with `SOURCES`. CareerKernel's
files are found through each README, so a new category needs no change here.
`shortlist.level` says new grad, experienced or None for a title and
description; it never decides what the boards keep (`classify`).

## `feed.json` is the backend's only view of the CLI scraper

Every CLI run writes `feed.json` from the same roles as the page. `feed.row()`
is the whole contract: its fields match `backend/app/schemas/jobs.py`, a field is
added in both or neither, and a new column needs its migration. Rows carry the
schema's enum values (`onsite`, `new_grad`). `feed.WORK_STYLE` is indexed, not
`.get`: a new label should fail the run, not become `null`. The scraper never
touches the database.

**`closings.json` says why each stored posting is not in the feed**, keyed by
apply URL; the import writes it as `job_postings.closed_reason`: `board_gone`,
`gone_from_board`, `filtered_out` or `replaced`. It is worked out from the store,
never from the last run's feed. A new reason needs the import's list and the
database CHECK widened by a migration first, or the import files it as
`unknown`. The import refuses to close more than half the published scraped jobs
at once (`backend/app/scraper/constants.py`). The first import after the two
week window came in closes most of a store's postings as `filtered_out`, so run
that one with `--allow-mass-close`.

## Logos

Read once per board from its board page and kept in `jobs.json` (the CLI) or on
the board's `scraper_schedules` row (the stack's `jobs` service, through
`backend/app/scraper/worker.py`, which calls `logos.fetch` for one board).
**`Provider.logo_pattern` accepts only each hiring system's own image host, and
those hosts must match `frontend/next.config.ts`'s `images.remotePatterns`
exactly**: `next/image` throws on any other host, which fails the whole Jobs
page. **Raise `logos.VERSION` with any new place to find a logo or website**, or
boards already stored as having none never get it.

The feed's `company_domain` is what the Jobs page draws a logo from when the
board has no upload: the website's own icon, which the stack's API reads once
and keeps (`backend/app/services/company_logos.py`), never Google's favicon
service (the stack stores no favicon link; the web app skips old ones).
Brandfetch is an optional extra, off unless `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID`
is set. **`logos.py` must import with no `checked_websites.csv` beside it**:
the API installs this package into its virtualenv without the CSV, and the
import raised `FileNotFoundError`; the API loads the repo's copy with
`logos.load_checked`. It comes from
`checked_websites.csv`, else the website the board named, else the favicon's
site, cut to a registered domain, never a hiring vendor's. A row goes into
`checked_websites.csv` only after its checks. Read `docs/logos.md` before
changing how a logo or website is found. `metrics.json`'s
`boards_without_domain` lists boards that go out with no domain.

## The page and tests

`internships.html` is one self-contained HTML table with no webfonts or CDN, so
it renders with the network off.

pytest, plain-`assert` style: `Test*` classes without `unittest.TestCase`,
`tmp_path` rather than `tempfile`. Tested where a bug would be silent: the
shortlist, and "new today" and "open roles" through `store.py` and `report.py`.
Where a board must be small enough to page by hand, shrink the page size or cap,
never the data.

## Committed data and outputs

`boards.csv` (the catalog), `checked_websites.csv`, `commoncrawl-boards.json`,
`learned_headings.json` and the discovery ledger are committed. `jobs.json` (the
store, with the `first_seen_at` history and per-board read ledger),
`internships.html`, `feed.json`, `closings.json` and `metrics.json` are
gitignored; the workflow above publishes `feed.json` to the `job-postings`
branch. Each machine keeps its own history; a fresh store counts nothing as
new on its first run, and `--offline` refuses to run until a live run wrote
`jobs.json`.

## Metrics

Every live run writes `metrics.json` (totals, and per provider: boards by outcome, postings scanned and kept, seconds), including `unread` (why boards stayed unread), `resting`, `boards_missed_once`, `widening`, `newest_first` and `boards_without_domain`. Judge a change to one provider run against run. `docs/coverage.md` has the ideas these serve.

Common Crawl's CDX index is a discovery source (`harvest_commoncrawl.py`), run by hand; it makes its own paced requests outside `Robots`.

Deliberate limits: the whole store is loaded each run; only matching postings are stored; Workday takes several runs to go round its boards.
