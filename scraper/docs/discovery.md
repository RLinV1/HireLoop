# Discovering more company boards

Discovery finds candidate boards on supported hiring systems. A successful read
confirms a board is live. It does **not** prove that the company name a
third-party source gave is correct. You decide that, by hand, before a new row
joins `boards.csv`. The scrape reads only the catalog as committed.

Discovery is a local, manual tool in HireLoop. No scheduled job runs it.

## Run it

From `scraper/`, with Python 3.12+:

```sh
python discover_boards.py --channel curated --limit 20
python discover_boards.py --channel hn --months 3 --limit 20
python discover_boards.py --channel openjobs --pool-limit 40 --report /tmp/pool.json
python discover_boards.py --channel commoncrawl --pool-limit 40 --pool-days 1 --pool-day 0
python discover_boards.py --url https://jobs.ashbyhq.com/acme --company "Acme"
```

Preview is the default and writes only a report. Repeat `--channel` to combine
sources. `--apply` appends validated, unambiguously named rows to the CSV; review
and commit the diff yourself.

Channels:

- `curated`: the public internship and new-grad lists, plus crypto-jobs-fyi's
  datasets. An Eightfold link there has no `domain=`, so it names no board.
  `hn`: monthly "Who is hiring?" threads.
- `ddg`, `github`, `google`: search channels. GitHub needs `GITHUB_TOKEN` or
  `GH_TOKEN`; Google needs `GOOGLE_CSE_KEY` and `GOOGLE_CSE_CX`; DuckDuckGo needs
  no key and may refuse requests.
- `openjobs`: a frozen pool of about 15,600 boards from another open project.
  `commoncrawl`: tokens harvested from Common Crawl's CDX index by
  `harvest_commoncrawl.py` (run by hand about every five weeks; commit
  `commoncrawl-boards.json`).

All requests respect robots.txt and pacing. Refusals are reported, not bypassed.
Credentials go only in request headers, never in logs or reports. Discovery uses
no database.

## Reading the report

`discovery-report.json` holds candidates, source evidence, statuses, posting
counts and `generated_at`. Unsupported URLs are under `unmatched`; source failures
are separate and give a nonzero exit, while successful results stay in the report.

- `validated`: a complete successful read. `already_known`: no request needed.
  `deferred`: outside this run's window (`--limit`, `--offset`).
- `needs_company` and `conflicting_companies` need a reviewed company name. Do not
  turn slugs or search snippets into names: every downstream card trusts
  `boards.csv`.
- A live board with the wrong company name is still wrong. `validated` is not
  approval.

## The pool channels

A pool board (`openjobs`, `commoncrawl`) is proposed only when it lists a posting
the shortlist keeps, under the name its own hiring system gives it
(`Provider.read_name`). A name that reads like a careers page or a program
("Careers at KKR", "Referrals Only"; `board_read.NOT_A_COMPANY`) stays
`needs_company`. Each pool board has a fixed day in a pass (`--pool-days`,
`--pool-day`), from a stable hash of its key. Never pick a day's boards by an
offset modulo the pool size: the size changes and a pass then skips or repeats
boards. `--pool-limit` only guards a run's time. Check a sample of pool boards'
names on the companies' own sites; if one is wrong, check every board from the
same run.

## Resolving indirect links

`--resolve` (shared code in `workit_scraper/board_resolve.py`) finds the board
behind a short link or a careers page. Links are grouped by hiring system, host and
company; at most three posting links are tried per group, stopping at the first
proof. Short links group by exact URL only, since one company's links can lead to
different boards. Budgets: `--resolve-limit` (default 100 groups),
`--resolve-seconds` (120), `--resolve-offset`; `--resolve-limit 0` skips it. The
deadline is checked before each robots check, pacing and request. Progress
persists in `discovery-resolution.json`. Budget exhaustion is normal deferral, not
a failure.

## Reviewing and keeping rows

- `discovery-review.json` is the durable ledger of evidence and decisions;
  `discovery-review.md` is generated from it. Never hand-edit the Markdown.
- Evidence (source, company, hiring system, token, posting count, validation time)
  is not proof of ownership. Zero postings is a valid read but still needs review.
- **To reject a proposed row, delete it from the CSV**: later runs infer the
  rejection and never restore it. Setting `decision: rejected` in the ledger
  queues removal for the next run; remove the CSV row yourself before keeping it.
  The scraper refuses a catalog that still holds a rejected board
  (`discovery_review.validate_catalog`).
- **To retire a board already in the catalog**, delete its row and add
  `"ats/token": {"decision": "rejected"}` to the ledger in the same change.
  Each stack then stops reading it (`sync_catalog_diff` in
  `backend/app/scraper/schedules.py`); its stored jobs leave the Jobs page as
  they pass two weeks. Until 2026-12-31 a stack that had stored the board kept
  reading it, and a dead one kept its company's Jobright jobs from getting links.
- **A corrected company name** reaches the board's stored jobs at its next read,
  even when its list has not changed.
- Reconsidering a rejection means removing its ledger entry on purpose.
- `--boards` and `--report` choose alternate files; report and catalog must never
  alias, even through links. Catalog updates are atomic and additive; run one
  writer at a time.

New boards then enter the normal pipeline (read, shortlist, import). Discovery
changes neither title filters nor provider readers. `build_boards.py` is a legacy
importer for curated lists: its output also needs review, and the scrape never
calls it.
