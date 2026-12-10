# 2026-12-10: fetch jobs when the app starts

## What changed
- **New `jobs` service** in `selfhost/docker-compose.yml`. It runs
  `backend/app/scripts/job_refresh.py`: one round when the stack starts,
  then one every `JOBS_REFRESH_HOURS` (default 3). A round is the backend's
  scrape worker cycle (`app/scraper/worker.py`: reads `scraper/boards.csv`,
  imports straight into Postgres, closes stale jobs), then Tailor's
  keywords for up to `JOBS_KEYWORDS_PER_ROUND` new postings.
- **Keywords come from the local Ollama only.** The loop builds its own
  one-endpoint chain from `JOBS_OLLAMA_URL` / `JOBS_OLLAMA_MODEL` and never
  reads `SCOUT_*`, so there is no hosted fallback. No Ollama (profile
  `local-llm` off) means the step logs one warning and is skipped.
- A failed round is logged and the loop waits for the next one.
  `JOBS_REFRESH_HOURS=0` runs one round and then idles (exiting would make
  Compose restart it straight into another round). The cycle lease stops a
  manual `scrape_worker` run and the loop from overlapping.
- **robots.txt is always honoured.** `Provider.skip_robots` is removed;
  SmartRecruiters' robots.txt disallows all bots, so its boards are skipped
  (`boards.csv` lists none today). Its reader stays, unused.
- **User-Agent** is now `hireloop-scraper/0.1
  (+https://github.com/RLinV1/HireLoop)`; the page fetcher is
  `HireLoop-BriefCheck/1.0`.
- `scraper/label_headings.py` (a by-hand tool) now asks a local Ollama
  instead of Groq.
- No GitHub Actions scrape existed on main (`.github/` was never imported);
  docs that pointed at `scrape.yml` now point at the `jobs` service.

## Verified
- Scraper tests: 1154 passed; ruff clean.
- Backend: new `tests/test_job_refresh.py` (6) plus the scrape worker,
  closures and keyword tests against a local pgvector Postgres: 102 passed.
- One real round of `job_refresh` against a freshly migrated Postgres with a
  3-board catalog: catalog synced, lease taken and released, summary
  logged. The build sandbox blocks the hiring systems' hosts, so every
  board was skipped as "robots.txt" (unreachable robots.txt = skip). No
  live board has been read through the new service yet.
- `docker compose config` renders the `jobs` service.

## Open
- Run the stack on a machine with internet and watch
  `docker compose -f selfhost/docker-compose.yml logs -f jobs` for the
  first round (expect tens of minutes for ~5,000 boards).
- Embeddings stay off (`EMBEDDING_PROVIDER=none`) in the `jobs` service;
  Best Match vectors from a local Ollama embedding model would be a
  follow-up.
- Scout, Tailor and resume reading still use `SCOUT_*`, which the user may
  point at a hosted model; only the scrape pipeline is forced local.
- Many upstream docs still describe WorkIt's GitHub Actions and team
  computer; the docs rewrite should sweep them.
