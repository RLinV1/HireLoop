# CareerKernel's and coawp's lists, and true levels (2026-12-28)

## What changed

- Two more public lists, `careerkernel` and `coawp` (`scraper/workit_scraper/lists.py`,
  `backend/app/scraper/lists.py`), migration `d7b3f0c8a915`.
- `shortlist.level` says new grad, experienced or None. CareerKernel's full-time jobs use it.
- A job's page credits both lists with links (`creditLink`, `frontend/src/lib/job-source.ts`).
- Workday has its own 300 description reads a round.

## Decisions and why

- **All full-time jobs, not only early-career ones** (Raymond's call), with early career and
  experienced kept apart (Raymond's call).
- **No level when nothing states one.** Marking those new grad would call a senior job entry
  level; marking them experienced would hide real first jobs.
- **Both lists because their terms allow it** (CC BY 4.0 with credit). Left out: zapplyjobs
  (its terms bar passing listings to other feeds), Notify (no license, weekly), dreamworkhq
  (links go to its own site), paid scraper services.
- Workday's bot check is never bypassed; these lists are how its jobs arrive.

## What is left

- About 1,500 of CareerKernel's 1,950 full-time jobs had no level from the title. Most are on
  Workday, so their descriptions rarely arrive. A filter option for "level not stated" is not built.
- "Free Job Postings API" (Product Hunt) claims 1.8 million US jobs; its terms were not found.

## How to pick up

`docs/job-pipeline.md` has the rules. The lists are renamed each season: update `COAWP` and
`CAREERKERNEL`.
