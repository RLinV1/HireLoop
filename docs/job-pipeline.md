# How job postings get into HireLoop

How a job posting travels from a company job board to a card the user can filter,
open and apply to. Each section stands on its own.

## Three words

| Term | Means | Example |
|---|---|---|
| **Hiring system** | Software companies use to post jobs and collect applications (an ATS) | Greenhouse, Workday |
| **Company job board** | One company's page on a hiring system, listing only its own jobs | Stripe's page on Greenhouse |
| **Job posting** | One open job on a company job board, and the row stored for it | "Software Engineer Intern" at Stripe |

HireLoop's own page of results is **the Jobs page** (`/jobs`), never a job board.

## 1. The big picture

```
 Company job boards        Scraper (Python)             Database (Postgres)
 on Greenhouse, Lever, ──▶ reads, keeps, reads  ──▶    job_postings, job_locations,
 Ashby, Workday, ...       the facts                   job_role_tags
                                                           ▲
 Browser ◀── Next.js ◀── FastAPI (GET /jobs ...) ◀─────────┘
```

| Stage | What it does | Where |
|---|---|---|
| 1. Find companies | A list of company job boards to read | `scraper/boards.csv` |
| 2. Scrape | Reads each board, keeps early-career postings, reads their facts | `scraper/workit_scraper/` |
| 3. Import | Loads the result into the database | `backend/app/scripts/import_jobs.py`, `backend/app/scraper/worker.py` |
| 4. Store | Postings, places, role tags | `backend/app/models/jobs.py`, `backend/alembic/` |
| 5. Serve | Filters, counts and pages the postings | `backend/app/routers/jobs.py`, `backend/app/queries/jobs/` |
| 6. Show | The Jobs page, search, a posting's page | `frontend/src/app/(seeker)/jobs/` |

The scraper never touches the database, and the website never touches the
database. Each hands its output to the next stage.

**Two ways in, one import.** The backend worker (`app/scraper/worker.py`, started by
`python -m app.scripts.scrape_worker`) reads boards as a library and calls
`import_feed` directly. The CLI scraper (`python3 -m workit_scraper`) writes
`feed.json`, and `import_jobs.py` loads it. Both end in `import_feed`, which owns
the upsert, location resolution and role tagging.

**The snapshot.** Every 6 hours the Scrape jobs workflow
(`.github/workflows/scrape-jobs.yml`) runs `python3 -m workit_scraper` on
GitHub Actions, checks the feed (`app.scripts.check_feed`: it must parse, and
it must keep at least half of the last feed's postings that are still inside
the two-week window, or undated), and publishes it gzipped as
`feed.json.gz` on the repo's `job-postings` branch, one commit replaced each
run (the full feed is about 90 MB of JSON, too big for `main`). A file over
40 MB gzipped is cut first (`app.scripts.trim_feed`): the oldest postings go. The scraper's
memory (`jobs.json`) lives in the Actions cache. Before its first round, an
empty stack's `jobs` service imports the newest snapshot (downloaded from that
branch, else the older `backend/data/feed.json` bundled in the image), so a fresh install's Jobs page is full within a minute
when the download works (`backend/app/scraper/snapshot.py`). The bundled copy
is refreshed by hand. Once its postings are older than the Jobs page's two
weeks, a stack that falls back to it shows nothing until its own first round. Seeded postings are ordinary board
postings: each board read claims the ones it finds, and a seeded posting no
board read lists within two days (a Workday or iCIMS posting: two weeks) closes (reason `unknown`). The public lists'
postings are not in the snapshot; each stack reads those lists itself.

Each round also adds the newest snapshot's recent Workday and iCIMS postings the stack does
not hold, by link or posting number (`add_missing`), since GitHub, or a person's home
computer, reaches boards a stack's own network may not. This runs before the public
lists' step, which then closes its own copy of a job added here. A list's job with no
description does not count as held, so the full posting takes its place.

**From a home computer:** `python publish_from_home.py` in `scraper/` reads only the Workday
and iCIMS boards and pushes their jobs to the `home-postings` branch, one commit replaced
each time. The next Scrape jobs run adds the ones its snapshot lacks
(`backend/app/scripts/merge_feed.py`), so they reach the live site within about nine hours.

Each user's stack still scrapes for itself; apart from Workday and iCIMS the snapshot only fills
the page until it has. The Compose `jobs` service runs
`backend/app/scripts/job_refresh.py`: one round each time the stack starts,
then one every `JOBS_REFRESH_HOURS` (3 by default). A round is one worker
cycle, then Tailor's keywords for up to `JOBS_KEYWORDS_PER_ROUND` new postings
from the local Ollama only. No outside service schedules it, and embeddings
stay off (`EMBEDDING_PROVIDER=none`) unless you set a provider. You can still
run `scrape_worker` or `import_jobs` yourself (`selfhost/README.md`).

**The small round, every hour** (`small_round`, 2027-01-01; `JOBS_HOURLY=0` turns it off).
People want to be the first to apply, so while the next full round is more than an hour
away a small one runs. It reads the public lists, then only the boards with a kept posting
from the last three days (`busy_boards`): quick hiring systems first, then the ones with a
cap on their reading time, Workday last. It adds only postings whose link is not stored and
tells followers. It reads no description pages, closes no board job and writes none of a
board's read times, failures or rests, so it cannot bring a closing forward ("When a posting
closes"). A public list read whole still closes its own postings. On 2027-01-01 the lists
took 177 requests and 45 seconds, and the 131 busy boards on quick systems 1,211 requests
and 6 minutes, and 46 on Oracle and BrassRing 363 and 4 minutes; 36 on Workday took
375 and 4 minutes, of which 11 loaded and 24 refused (12 minutes at most). A board that refuses is asked once more at the end, inside the same 12 minutes. Scrape Health shows admins one message
with the boards not read and why, from the task log's `hourly round: ` rows.

**Simplify, SpeedyApply, coawp, CareerKernel and Jobright.** At start-up, and after the boards in each round, HireLoop reads
Simplify's public GitHub lists (`SimplifyJobs/New-Grad-Positions`,
`SimplifyJobs/Summer2027-Internships`, every category, active), SpeedyApply's four US lists
(`speedyapply/2027-SWE-College-Jobs` and `2027-AI-College-Jobs`, software and AI only, with
the pay it states), coawp's one file (`coawp-com/US-Internships-2027`, US internships and
co-ops in every field), CareerKernel's (`Careerkernel-io/2027-New-Grad-Jobs`, full-time, and
`Summer-2027-Internships`, one file per field) and Jobright's 34
(`jobright-ai/2026-<field>-New-Grad` and `-Internship`: software, engineering,
accounting, marketing, sales, support, HR, legal, education and the rest,
`JOBRIGHT` in `lists.py`). Only jobs from the last two weeks are added: about 18,000
of 56,000 rows on 2026-12-27. They are also how jobs on Workday reach a server Workday
refuses (`scraper/docs/workday.md`). They name
postings on company sites (Amazon, Apple, Microsoft) and boards HireLoop does not
read yet. Each becomes a posting with `job_postings.source` set to `simplify`,
`speedyapply`, `coawp`, `careerkernel` or `jobright` and the list's facts.

**Early career or experienced.** Every list but CareerKernel's full-time one holds only
early-career jobs. That one also names nurses, store staff and some later-career jobs, and
Raymond chose to add all of it (2026-12-28), with the two kept apart. So its jobs get a
level only from words that state one: the title first ("Graduate", "Trainee"; "Senior",
"Manager", "II"), then the description's years of experience (one or less is new grad, two
or more is experienced). A job that states neither has no level: it shows with no filter
picked and in neither Experience Level option. On 2026-12-28 about 1,500 of its 1,950
full-time jobs had no level from the title, most of them on Workday, whose pages the live
site can rarely read.

**Credit.** coawp's and CareerKernel's lists are CC BY 4.0. A job's page links to the list's
site and the license (`creditLink` in `frontend/src/lib/job-source.ts`). Keep both.

**Their descriptions.** After the lists, each round reads the posting behind up to 300 list
jobs, and up to 300 more on Workday, from the last two weeks that have no description (`describe_lists` in
`backend/app/scraper/descriptions.py`), which fills in the description, work style, visa
wording and any pay range. It works where the link names one posting on a hiring system
the scraper reads and the site allows it. It honours robots.txt and the scraper's own
limits: on 2026-12-28 iCIMS and SmartRecruiters did not allow it and Workday refused, so
those jobs keep the list's facts until a board read or the snapshot brings the full posting.
Jobright's links are never opened.

- **English only, for now** (Raymond's call, 2026-12-27): a posting whose title is in
  another language is left out, from the lists and from company job boards alike
  (`shortlist.in_english`, read by the live site, every install and the GitHub snapshot).
- **US jobs only, for now** (Raymond's call, 2026-12-27): a job whose every place is outside
  the US is left out, from the lists, the boards and the snapshot alike (`outside_us` in
  `backend/app/scripts/import_jobs.py`). A job with a US place among others stays, and so does
  one that names no place HireLoop can read ("Remote"). Each round also closes stored jobs
  abroad (`keep_us_jobs`), reading their place again first, so a place the resolver once
  misread moves back instead. A job a user saved, applied to or made a document for stays
  open, and a job a user adds by link is never touched.
- A posting a board read found wins: same link, same posting number, or the same job
  by company, title and place (`backend/app/scraper/same_job.py`). Titles are compared
  as words, without season, year, length ("4 Months"), work style and "new grad" synonyms, and
  without the posting's own place at the end ("(NY)"); any other word
  that differs makes two jobs. Between lists, Simplify's wins, then SpeedyApply's,
  coawp's, CareerKernel's, then Jobright's. Jobright is last because the others' link is the employer's form and Jobright's is jobright.ai's page for the job (its public
  page does not name the employer's link: it needs a sign-in, checked 2026-12-31).
- A Jobright job the company's own board lists gets the employer's link and the board's
  date, and becomes that board's job (`source` empty). The round's board cycle hands over
  everything those boards listed, titles the early-career filter drops too, so this makes
  no extra request. Every board of the company must have been read that round and exactly
  one posting must fit, with the same level, in a place both texts name, and not put up
  after Jobright first had the job; else the jobright.ai link stays. A Workday read stops
  at the two-week window, so a job over 11 days old gets no link there. A new job waits for its
  company's next board read.
- Links switch during the round, not at its end: once a company's boards are all stored,
  `link_employers` moves its stored Jobright jobs and commits (`jobs_linked` in the "Round
  done" log line). A deploy restarts the round, and on 2026-12-30 three deploys in half an
  hour kept every link waiting.
- **Copies of one employer posting become one job** (`link_employers`), whatever their titles.
  The posting is the one on the company's board with a list job's posting number or link, or
  the one a Jobright job is by the rules above. Every stored row naming it is a group. The
  board's own row is kept, else one a user works with. Each other copy a user works with, and
  each Jobright copy, is merged into it like an admin merge with no admin, hand-added ones
  too: applications move, and an admin can Restore it. A copy someone started filling within
  the hour waits for the next round, and a pair an admin restored or marked Not Duplicates
  stays apart. A kept list job takes the posting's link, title and date and becomes the
  board's job when it is Jobright's, a merged copy held that link, or the posting's title
  says something its own lacks (a word, level, year, season or length) and leaves out no
  level, year, season or length it states, nor a word when other postings there share the title
  (Niantic titles three research internships "PhD R&D Intern"); never while a closed row outside
  the group names the posting. Before
  2027-01-01 Simplify's "Software Engineer" and Jobright's "Software Engineer - December 2026
  Graduates" stayed two jobs, so a submit on one left the other In Progress. Two postings at
  one company are two jobs.
- Jobright and `boards.csv` often name one company differently ("BMO", "Bank of Montreal").
  `company_key` in `same_job.py` ignores spaces, and `_NAMES_AT` pairs a name with its
  website. A pair needs both, so another company with that name never joins. When Jobright
  jobs of a company with a board keep their jobright.ai link, check its name there first.
- Two companies can share a name once "Group" or "Corp" is dropped. `_WHOLE` in `same_job.py`
  keeps that word where it is all that parts them: Brunswick and Brunswick Group, Boyd and
  The Boyd Group, Andersen and Andersen Corporation, Brain Co. and Brain Corp. Where the names
  are the same (Ontic, Roadrunner, Figure), one gets its longer name in `boards.csv` and a
  website pair. Until 2026-12-31 each pair counted as one company, so a Jobright job could get
  the other one's link. `test_same_job.py` checks each against the real catalog.
- Jobright lists old jobs again as new. A job is dated by its id (the first 8 hex digits
  are the time Jobright first added it) when that is earlier than the listed day.
- Jobright's own copies of one job in one place become one. A Jobright job a user
  saved, applied to or made a document for takes the link of the one copy that fits, on another
  list or a board, and keeps its id (`_take_links`); the unused copy closes. Before 2026-12-31 it
  kept its jobright.ai link beside that copy, for every user to see twice. Where two postings
  fit, both stay.
- Where no employer posting is known, two copies users work with become one by title (`join_copies`, `backend/app/services/same_application.py`),
  at the start of each lists round, over stored jobs open or closed. Everyone moves to the
  employer's copy; a person on both keeps one application: the further stage, both notes and
  events, one set of sent answers. It cannot be undone, so it asks more than a link does: a place
  read on both sides, dates within 30 days, one posting that fits. An application in progress or
  queued waits, since the extension holds its job id, unless the other copy was already sent.
- **One job on two of a company's boards becomes one** (`backend/app/scraper/board_copies.py`),
  each round after the boards and the snapshot, before the lists (`JOBS_JOIN_COPIES=0` turns it
  off). A company can list a job on its main board and its campus board (BGE, Astera Labs), on two
  Workday sites of one tenant, or on an old and a new hiring system. Two open board postings are one
  job when they share a posting number on one site (a Workday requisition), or when they are on two
  boards of one company with the same title (as the lists compare them), the same place and dates
  within 3 days. Two numbers on one Workday site stay two jobs (BMO's `external` and `campus`), and
  a group where one board holds two of the postings is several openings and stays whole. The copy
  with a description is kept, else the one stored first. The join is an admin merge with no admin,
  at most 300 a round: applications move, the copy stays closed, and an admin can Restore it from
  Admin > Duplicates for 90 days. A restored pair, or one an admin marked Not Duplicates, is never
  joined again. On the 2026-12-31 snapshot it joins 28 copies, none wrong, and leaves 6 pairs
  apart (`backend/app/scripts/measure_copies.py` measures a feed file).
- **An admin merges what the rules miss** (`services/merge_jobs.py`), from a person's report
  (Report Job on a job, or Report Duplicates on rows picked in the Tracker), in Admin > Job Reports,
  or on two rows an admin picks in the Tracker. A report changes no job, whatever its reason. The deleted copy keeps its row, closed, with `merged_into` naming the kept job: imports
  and lists skip such a row, so a scrape never reopens it, and its link leads to the kept job
  (`kept_job_by_link`, which follows a chain of merges). Unlike `join_copies` it can be undone for
  90 days (`job_merges`, `job_merge_people`): Restore gives each person their own two applications
  again and keeps anything they changed since. A merge waits while someone else is filling the
  copy (an application started, or answers saved, in the last hour).
- "Engineer" and "Engineer, New Grad" are one job only when both are known to be early
  career. A job with no level, or an experienced one, needs the same title.
- **Jobright's 17 internship lists name only their newest 100 jobs** and change every hour; the
  engineering one adds up to 50 an hour. So each round also reads the versions GitHub kept since
  the last round (`lists.read(since=...)`, `history_since`). While no more internships are stored
  than one read names, it goes 13 days back instead and reads every third version. A Jobright
  internship never closes for leaving its list, only after 120 days; until 2026-12-31 it closed
  within hours of being pushed off. Jobright's web tables (Airtable) hold the same jobs, but
  Airtable's robots.txt disallows `/embed/` and `/shr`: never read them.
- CareerKernel drops every job after 14 days, open or not, so a job it stops naming closes
  only if it was posted under 11 days ago, or over 120.
- Two posting numbers on one site are two jobs, whatever their titles. `posting_key` reads the
  number where that hiring system puts it (`_NAMED`). Until 2026-12-31 it took the last long
  number or id in any link, so different jobs of one ADP company counted as one and were hidden
  (153 jobs on ADP, Workday and Taleo that day).
- A company the sources name differently is joined by a short list in `same_job.py`. A name
  paired by website there still matches its plain name on the other lists, which give no
  website ("JLL" on Simplify).
- A list posting closes when a list read whole no longer names it
  (`gone_from_board`), or when a board now has it (`replaced`).
- None of the repos has a license file. HireLoop copies nothing from them into the repo;
  each user's own stack reads the public files. `JOBS_LISTS=0` turns it off.
- Code: `backend/app/scraper/lists.py` (dedupe, import, closing) and
  `scraper/workit_scraper/lists.py` (reading the lists).

## 2. Finding companies

No hiring system publishes a directory of its boards, so HireLoop keeps its own list,
`scraper/boards.csv` (several thousand boards). It grows by discovery, a manual,
reviewed process (`scraper/docs/discovery.md`) that reads public internship lists,
hiring threads and other sources for apply links. The lists are only a phone book:
every posting is read from the company's own board, so HireLoop sees postings the
lists never named, full descriptions and a reliable signal when a posting closes.

How each hiring system is read:

| Hiring system | How a board is read |
|---|---|
| Greenhouse, Ashby, Lever, Recruitee, Pinpoint | One request. Greenhouse then reads each kept posting's page; Lever asks for a one-second delay |
| Workable, BambooHR, Rippling, JazzHR | A list, then each kept posting's page or record |
| Jobvite | A list, its cut categories' search pages, then each kept posting's page |
| iCIMS | Its sitemap in one request, then each kept posting's page |
| Workday, Oracle | Paged (20 or 200 a request), so a run reads as many boards as fit in a 12-minute budget, least recently read first. A Workday board is paged only as far as the two-week window |
| TikTok, Jibe, SuccessFactors, Eightfold | Paged, read whole or not at all |
| Phenom | Paged, 500 a request, in one cookie session; then each kept posting's page |
| BrassRing | The search page's session, then its list, 50 a request, descriptions included |

Workday is the biggest and slowest. A 12-minute run reaches roughly 100 to 160 of
its ~1,650 boards (an estimate from a short live run, `scraper/docs/workday.md`), so a
Workday posting can take days to appear or leave. Some boards are skipped
(robots.txt asks crawlers to stay off, or too large to read).
Quirks per system: `scraper/docs/providers.md`.

## 3. Scraping

### What one run does

| Step | What happens |
|---|---|
| 1. Pick boards | A board that ever had a kept posting is read every run, unless its kept postings have not changed (it then rests 4 hours, doubling to 24). Other boards are read one run in three. A board that fails repeatedly rests |
| 2. Read politely | Checks each site's `robots.txt`, waits between requests and names itself honestly. Each hiring system has its own lane, so a slow one holds up no other |
| 3. Keep postings | A title must be **early career** (intern, co-op, new grad, junior, trainee, campus...). Senior, staff, principal and managers are out. A title with no stage word is kept when its description asks for 0 or 1 years. A posting must also be from the last 14 days (`shortlist.recent`): the employer's date, else when the scraper first saw it, and one with neither counts as new. An older one stays in `jobs.json`, leaves the feed and gets no page read |
| 4. Fetch pages | Systems whose lists lack the description, pay or exact date have each *kept* posting from the last two weeks read once |
| 5. Read facts | Pay, job type, work style, start term, years and visa sponsorship from the posting (`scraper/docs/card-facts.md`) |
| 6. Merge duplicates | Postings sharing one apply link become one with all their places. A Workday job on several careers sites is one role. In the stack, copies on two of a company's boards join after the round (`board_copies.py`) |
| 7. Write | The worker writes in batches of 50 boards. The CLI writes `jobs.json` and `feed.json` |

### Which postings are kept

Every field is kept, because HireLoop is for people of every major. The stage
decides; the field only files. Each kept posting gets one category (or two for
engineering jobs that are two at once) plus specialties: software, data and AI,
hardware, quant, product, engineering, business, finance, marketing, sales, HR,
design, law, consulting, support, arts, policy, education, or `other`
(`scraper/docs/categories.md`). The backend ignores these categories and tags each
job by title with its own role list (`docs/search.md`).

### Reading the facts

Use the hiring system's own field first, then the description's text, and never guess.
A missing fact stays empty. Two exceptions are measured rules: work style falls back
to "On site", and job type to full-time for a new-grad role. An internship's job type
is always `internship`, with the level `student`. Both come from the title when
the posting is first listed, before its page is read: pages wait in a queue for
days on a new install, and the Internship filter would hide the posting until then.

Visa sponsorship is `sponsors`, `no_sponsorship`, `citizens_only` or empty.

A description keeps only what says what the job is: intro, Overview,
Responsibilities, Requirements, Preferred Qualifications, Pay, Details, then
Benefits, How to Apply and About the Company (shown last, folded; matching,
keywords and Tailor never read them). Legal notices are dropped. Facts are read from
the whole text first, so leaving text out loses none. A description is cut at 8,000
characters (`scraper/docs/sections.md`).

### The backend worker

Four async readers read boards (no database) and queue results; one writer batches 50 boards or 60 seconds into one transaction (`import_feed`, source and schedule updates, a task log). A **cycle lease** stops two workers at once. An unchanged board fingerprint (kept ids and apply links) skips the import; the board's list is still written to `job_sources` and the read still advances, so the two-read closing rule holds. Phase 2 fetches description pages (up to 500 a cycle, newest posting first); a description only enriches a posting, never filters one out. It also fills a missing posting date and an empty location from what the page states. Closure detection runs last. State lives in `scraper_schedules`, `scraper_tasks` and `job_sources` (the CLI keeps it in `jobs.json`).

### When a posting closes

**A posting leaves only after two complete reads of its board in a row without it.**
One was once enough, and one bad answer (an empty list during an outage) closed a
whole board. Partial and failed reads count as nothing. When most of one hiring
system's boards with postings answer empty in the same run, those answers count as
no read. A board holding a posting missed once is read first next run. A board that
answers "no such board" twice after we read it before counts as a complete read with
nothing open. A Workday board is read through the two-week window or not at all, and
a Workday posting that was already older than the window at the board's last read
(or has no date) is not closed as gone. A board that fails to
load keeps its postings as they were.

**Then each job's own page is asked** (`backend/app/scraper/gone_links.py`,
`scraper/workit_scraper/gone.py`). A public list can name a job for weeks after it
closes, and a board that stops answering closes nothing. Each round opens up to 1,500
jobs' links, tracked ones first and the lists' jobs before the boards', at most 150 on one
site. Only "not found" (404 or 410) or Greenhouse's and Workable's marked error page closes
a job (reason `link_gone`). It is asked about again, and opens when its page is back. Lists
cannot reopen it; a board read can. Dover answers 200 for a closed job, so its jobs are
looked up in its sitemap of open jobs (on 2027-01-01, 3 of SpeedyApply's 28 Dover jobs were
missing from it). A site that calls more than half of four or more jobs closed is not
believed that round. Jobright's and Workday's pages are never asked, and a site that answers
200 for a closed job goes unnoticed. `JOBS_CLOSED_CHECK=0` turns it off.

**An admin can close a job** from its page, the Tracker or a report (reason
`closed_by_admin`, `backend/app/services/close_jobs.py`). No import opens it again; only
the Undo in the message does.

**Only full rounds count as reads.** The hourly small round leaves `last_read_at`,
`prior_read_at` and `missing_at` alone. If it moved them, an outage of one hour would be two
reads without the job and close it. A posting it sees is marked seen, which can only keep it
open.

### Logos

A company's logo is read once per board from its own page (in the stack, by the
`jobs` service, kept on the board's `scraper_schedules` row), and each job carries
a `company_domain`. The card shows, first that loads: Brandfetch's icon by that
domain (only when `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` is set), the logo the
employer uploaded to its board, the website's own icon as the stack keeps it
(`GET /company-logos/<domain>`, read once from the company's site and stored in
`company_logos`), else the company's initials. Jobs the cycle didn't read
(resting boards, Simplify's and Jobright's lists) get theirs after each round
from `backend/app/scraper/logo_backfill.py`. `COMPANY_LOGOS=0` reads no logo
at all (`scraper/docs/logos.md`, `selfhost/NO-PHONE-HOME.md`).

## 4. Import

`import_jobs.py` loads `feed.json` in **one transaction**: if any step fails, nothing
changes.

| Step | What happens |
|---|---|
| 1. Check | Every row is validated against `schemas/jobs.py` |
| 2. Read places | Each location text becomes place codes (section 5.2) |
| 3. Upsert | New postings are added, changed ones updated, unchanged ones left alone. A posting is identified by its apply link. A changed description clears its vector and keywords. A row that states no date or location keeps the stored one, and a row with no description keeps the stored description and every fact it does not state. A job a user added by link whose job is in the feed under another form of its link is taken over first |
| 4. Places | Each posting's `job_locations` rows are brought in line |
| 5. Role tags | Each title is matched against `job_roles`; `job_role_tags` rows are brought in line. The report lists titles that matched no role |
| 6. Close | Postings no longer in the feed are closed, with the reason from `closings.json` (`board_gone`, `gone_from_board`, `filtered_out`, `replaced`), else `unknown`. `filtered_out` also covers a posting that aged out of the two-week window |

After a committed import, it embeds and extracts keywords for this run's new or
changed jobs only (`--keywords-limit`, `--embed-limit`); backlogs are filled by hand
with `--embeddings-only` and `--keywords-only`. Embedding runs only where an embedding
provider is configured. `--dry-run` does everything, then rolls back.

**Safety net:** the import refuses to close more than half the published scraped
postings at once and rolls back, unless run with `--allow-mass-close`. A broken
scrape fails loudly instead of emptying the Jobs page. The first import after the
two-week window came in closes most of a store's postings as `filtered_out`, so
run that one with `--allow-mass-close`.

## 5. Storage

### 5.1 `job_postings`

Scraped postings and ones a user added by link share this table.

| Column | Holds |
|---|---|
| `title`, `company_name`, `apply_url`, `company_logo_url` | What the card shows. `apply_url` is unique |
| `description` | The kept sections under fixed headings, for the posting's page, search and Scout |
| `location_raw`, `location_label` | The location as written, and the card's "San Francisco, CA" (written by the import) |
| `work_style` | `remote`, `hybrid`, `onsite`, or empty |
| `experience_level` | `student` (every internship) or `new_grad`; `experienced` or empty only for CareerKernel's jobs |
| `job_type` | `full_time`, `part_time`, `contract`, `internship`, or empty |
| `salary_min`, `salary_max`, `salary_currency`, `salary_period` | A range with its period (hour, week, month, year) |
| `start_term`, `min_years_experience`, `sponsorship` | "Summer 2027"; a number; the visa value |
| `status`, `posted_at`, `closed_reason` | Draft, published, paused or closed; the board's posting date; why it closed |
| `first_listed_at`, `relisted_at` | Both set only for a job put up again: its first day and its newest |
| `added_by_student` | A job a user added by link (`POST /jobs/added-by-link`, ADR 0008): company, title and link only. The Jobs page, search and Scout never show it |
| `embedding`, `fts`, `keywords`, `keywords_hash` | Matching, search, and Tailor's keywords (`backend/app/services/matching/`) |

### 5.2 `job_locations`

One row per place: a country code and optionally a state (`US`, `US-CA`). Filtering
reads these rows. **No city is filtered on**: state is as fine as the filter goes.
The card gets the city from `location_label`, written by the import from the
resolver's pick. "Remote" has no rows, since remote is a work style. Other countries
file under `ZZ` ("Other"). An office code ("PL-Warsaw-Lixa C") is labelled
with its city alone, or "City, ST" in the US. The resolver
(`backend/app/services/location_resolver.py`) handles typos and abbreviations.

### 5.3 `job_roles` and `job_role_tags`

`job_roles` is a short fixed list of job titles; `job_role_tags` links a posting to
each role its title names, or `other`. `backend/app/services/role_resolver.py` fills it
(`docs/search.md`).

### 5.4 Changing the schema

Alembic owns the schema. A new column is a migration. **Claude never applies one**:
write it, check it offline with `--sql`, and tell the user to run it
(`backend/alembic/CLAUDE.md`). Prefer expand then contract: add beside, switch the
code, drop later.

### 5.5 `job_applications`

An applicant id and a posting id with a `stage`, `created_at` and `applied_at`. A
Save button writes `saved`; Apply Now writes `in_progress` (over `saved`, never
over a later stage); answering "Did You Apply?" after Apply Now writes
`applied`; auto apply writes `queued` and moves it on. Saving never moves a later
stage back. A join table keeps the import's upsert from rewriting it.

## 6. The API

Public, no sign-in needed. A signed-in applicant's token, when sent, leaves out
postings on their Tracker (saved, applied and after); a job only queued for auto
apply stays in.

| Endpoint | Returns |
|---|---|
| `GET /jobs` | A page of published postings from the last two weeks, newest first, no descriptions |
| `GET /jobs/count` | How many match |
| `GET /jobs/facets`, `GET /jobs/locations`, `GET /jobs/roles` | Filter options with counts |
| `GET /jobs/{id}` | One posting with its description, or 404 once closed |
| `GET /jobs/{id}/match` | Signed-in: its match score and reasons |
| `POST /jobs/{id}/applied`, `POST /jobs/{id}/started`, `POST` / `DELETE /jobs/{id}/saved` | Applicants only: mark applied, in progress, save, unsave |

Every posting carries `auto_apply`, true when its `apply_url`, or the `form_url` its
own job list names (iCIMS behind a company's careers site), is on a hiring system
the extension can fill (worked out from the URL, never stored: every hiring system the fill engine fills,
`SYSTEM_HOSTS` in `backend/app/auto_apply/hosts.py`, less `NOT_YET`: Workday, for now).

**Filters** (`GET /jobs`, `/jobs/count`): several values in one filter mean any of
them; different filters combine with and. `location` (a place row, or a remote
posting naming none), `work_style`, `experience` (`new_grad` also matches every
internship), `job_type`, `role`, `custom_role` (a typed role matched in titles),
`posted_within`, `min_pay`/`max_pay`/`pay_per`
(compared as yearly US dollars), `start_term`, `visa`, `auto_apply`, `ai_training`, `q` (search,
`docs/search.md`), `limit`, `offset`.

**The Jobs page shows only the last two weeks** (`in_window` in
`app/queries/jobs/filters.py`; `RECENT_DAYS` 14 in `app/scraper/constants.py`,
matching the scraper's `shortlist.RECENT_DAYS`): a posting counts by its `posted_at`, or by
`created_at` (its first import) when the employer gives no date. The list, the
count, Best match and the filter counts all keep to it; a job read by id (the
Tracker, auto apply, one job's page) does not. `posted_within` takes 1 to 14
days and only narrows it (the page offers 24 hours, 3 days, a week, 2 weeks).
The board worker drops a posting its list dates before the window
(`worker.read_board_listing`), so it is never described or imported.

**AI training gigs are hidden unless `ai_training=true`** (Raymond's call, 2026-12-31:
HireLoop is for full-time jobs and internships). These are paid tasks: AI trainer, AI
tutor, rater and survey work. `backend/app/services/ai_training.py` tells them by title,
or by company for Prolific, whose postings are all studies or AI training. They are left
out of the list, the count, Best Match, Home, similar jobs, job alerts, followed
companies' alerts and auto apply's matches. A job read by id (the Tracker, its own page)
and a company's own page still show them.

- `GIGS` always counts as a gig. `TASKS` counts only when the title names no builder
  (`BUILDERS`), so "Software Engineer - AI Training" stays. Take new words from real
  titles, and add each to `backend/tests/test_ai_training.py` beside a real job that
  must stay.
- Staff annotators ("Data Annotator" at Torc Robotics) and data collection jobs stay:
  they are ordinary jobs with an employer.
- The patterns run in Postgres and in Python's `re`. Never use `\b`: in Postgres it is a
  backspace.
- `JobFilters.hide_ai_training` is off by default, so a query that names its jobs by id
  hides nothing. A new list of jobs must set it (`read_filters` does).

**A filter hides postings that do not state that fact.** A salary range hides the
roughly 40% that give no pay. That is deliberate: a posting cannot be shown as
matching a fact it never stated.

## 7. The Jobs page

- Filters live in the address (`/jobs?work_style=remote&role=quant`), so a reload or
  a shared link keeps them. A value the API would refuse is dropped.
- The first 50 postings load, and Load More adds 50 more with the same filters.
- A card's location shows the import's label, or several as "Austin, TX +3 more".
- A posting's page (`/jobs/[id]`) shows the facts, the description with headings
  recovered, and actions: Save, Copy Link, Ask Scout, Auto Apply (where
  `auto_apply`), Tailor My Resume, and Apply Now (the company's own page, then "Did
  You Apply?").
- The app scrolls inside its own panel, so it restores your place itself: Back and
  Forward return to where you were; "Back to Jobs" keeps Load More pages for 60
  minutes; a sidebar link starts at the top.

## 8. Known limits

| Limit | Why |
|---|---|
| Employers' own careers sites (TikTok is the exception, Apple, Amazon) and SmartRecruiters' postings go mostly unread | No board to read, or its robots.txt disallows bots |
| A Workday posting can take days to appear or leave | A run reaches only part of Workday, which refuses many requests |
| The biggest Workday boards can be skipped | The two-week window holds more than a read's limit, and no filter splits it |
| Some Workday cards have no logo | Careers-page images are banners; some careers sites link no website |
