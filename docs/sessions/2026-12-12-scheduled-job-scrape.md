# 2026-12-12: scheduled job scrape on GitHub Actions

Raymond asked for "a github worker to do the scraping to update the repo job
postings". This reverses the 2026-12-10 rule "no GitHub Actions job".

## What changed

- `.github/workflows/scrape-jobs.yml`: every 6 hours (minute 23) and by hand
  (`full`, `allow_drop` inputs). Runs `python3 -m workit_scraper` in
  `scraper/`, keeps `scraper/jobs.json` in the Actions cache, checks the feed
  with `backend/app/scripts/check_feed.py` (parses, non-empty, at least half the
  committed postings), then force-pushes `chore/job-postings-refresh` and
  opens and squash-merges `chore(data): refresh job postings`. Only on
  `RLinV1/HireLoop`, never on a fork.
- `backend/app/scraper/snapshot.py`: `job_refresh` seeds an empty stack from the
  newest snapshot before its first round (GitHub raw `main`, else the image's
  copy), and each round `sweep`s seeded jobs no board read found in two days.
  `JOBS_SNAPSHOT`, `JOBS_SNAPSHOT_URL` in Compose and `.env.example`; a line in
  `selfhost/NO-PHONE-HOME.md`.

## Decisions

- **A pull request, not a push**: `main`'s ruleset requires pull requests and
  has no bypass actors. The Release workflow already merges its own pull
  requests with the workflow token, so the repo allows it.
- **`chore(data):`** so Release Please never releases it; a merge made with the
  workflow token starts no other workflow either (no OpenSpec or Versions run,
  no Release run). These data pull requests carry no OpenSpec change.
- **Every 6 hours**, not 3: half the commits, and 6-hour runs still cover all
  three quiet-board slots.
- **Seeded rows are plain board jobs** (no new `source` value), so no
  migration and no UI change. Closure uses the absence of a `job_sources`
  row; the sweep waits for some board's second complete read so an offline
  stack keeps its snapshot.
- Simplify and Jobright postings stay out of the snapshot; each stack reads
  them itself.

## Left / how to pick up

- The workflow has not run yet. After merge, start it once by hand (Actions >
  Scrape jobs > Run workflow) and check its summary and the merged pull request.
  The first run has no cache, so nothing counts as new.
- If the run fails at "Open and merge" with "not permitted to create pull
  requests", tick "Allow GitHub Actions to create and approve pull requests"
  (`docs/releases.md`, One-time setup).
- Repo size grows by each snapshot's diff (about 6 MB file, compressed deltas).
  If that ever matters, move the snapshot to its own branch and point
  `JOBS_SNAPSHOT_URL` at it.

## Later the same day: snapshot moved off `main`

Raymond: "why is the refresh job not working". The first run (21:12 UTC)
actually succeeded and merged #91, but #91 put an 88 MB feed (18,604 roles)
on `main`, and its bot pull request's OpenSpec and Versions runs showed as
failed (no jobs: the branch was already deleted on merge). Fix (branch
`fix/job-snapshot-data-branch`): publish `feed.json.gz` (19 MB) as a
one-commit, force-pushed `job-postings` branch; no pull request, no checks,
nothing on `main`. `main`'s `backend/data/feed.json` is back to the 6 MB copy.
`JOBS_SNAPSHOT_URL` now points at the branch. After merge, run the workflow by
hand once and check that `job-postings` exists.

## Size cap (branch `feat/snapshot-size-cap`)

Raymond asked for a measure that truncates the oldest jobs if the compressed
file gets too big for GitHub. `trim_feed.py` runs before the publish step and
keeps the newest postings that fit 40 MB gzipped (now 19 MB). Tried on the real
feed with a 10 MB limit: kept 9,092 of 18,604, 9.85 MB.
