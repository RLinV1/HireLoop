# 2026-12-11: empty job list in Write a Cover Letter

## What changed

- Raymond saw "A Saved Job" > "Pick a job" open with nothing in it.
- Causes found in `frontend/`:
  - `listLetterJobs` (`src/lib/letter-actions.ts`) dropped every closed
    posting. When all saved postings had closed (or a stale fetch marked them
    closed), the list was empty. Closed ones are now listed last, marked
    "(closed)". The API already accepts them (`postings.reachable` allows a
    tracked posting).
  - The dialog stays mounted on the Cover Letters page and read the list only
    on its first open, so a job saved later never showed until a page reload.
    It now reads the list on every open.
  - An empty list showed an empty picker. It now says "No saved jobs yet" with
    a link to the Jobs page and a button to paste a posting.
- `docs/cover_letters.md` records the rule.

## Left

- Not checked against Raymond's own data: if his account has no saved jobs,
  the new empty state is what he will see. Save a job on the Jobs page to fill
  the list. His stack predates PR #25's fetch fixes; rebuild it to get fresh
  postings.
