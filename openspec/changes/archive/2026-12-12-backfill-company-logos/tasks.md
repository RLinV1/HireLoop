## 1. Backfill

- [x] 1.1 `logo_backfill.backfill_logos`: board behind the job (listing board or apply link), own site, same company
- [x] 1.2 Read each board page once (catalog boards kept on the schedule, others once per process), at most 300 a round
- [x] 1.3 Run it after the lists in every `jobs` round; a failure costs only logos

## 2. Import keeps logos

- [x] 2.1 `import_feed` keeps a stored logo and domain when the feed names none

## 3. Tests and docs

- [x] 3.1 Tests: list job on a hiring system, catalog board kept, own site then same company, off switch, re-import keeps logo
- [x] 3.2 `backend/CLAUDE.md`, `docs/job-pipeline.md`, session note
