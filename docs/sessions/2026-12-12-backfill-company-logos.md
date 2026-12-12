# 2026-12-12: Backfill company logos

## What changed

Raymond still saw initials after PR 55. Two causes:

1. His PC ran an old `hireloop-api:local` image (built before PR 55) and the
   database was at `f2b7c4e9a1d6`, so no logo code or `company_logos` table
   existed. Fix: `git pull`, then `docker compose -f selfhost/docker-compose.yml
   up -d --build --wait` (the `migrate` service applies the migrations).
2. Even with PR 55, most jobs got no logo: the cycle reads a board's logo only
   when it reads the board (resting boards wait days), list jobs name none, and
   each list re-import wrote None over any logo.

This change adds `backend/app/scraper/logo_backfill.py` (run after the lists
each round) and makes `import_feed` keep stored logo columns when the feed
names none.

## Decisions

- Board behind a job: the `job_sources` board, else the board its apply link
  names (`providers.urls.board_keys`). Boards outside the catalog are read once
  per process; at most 300 board pages a round.
- Then the employer's own site from the link, then another job of the same
  company (whole name, case aside).

## What is left

- Not run on Raymond's stack yet (needs the rebuild above).
- Simplify jobs on hiring systems with no board page (iCIMS, Oracle) and no
  same-company job still show initials.

## How to pick up

`backend/CLAUDE.md` ("Company logos"), `app/scraper/logo_backfill.py`.
