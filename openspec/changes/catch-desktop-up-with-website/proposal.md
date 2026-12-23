## Why

Raymond asked (Dec 23) to keep the apps up to date with the main app. Two
things the website does that the desktop app didn't: the Tracker shows a
saved job as In Progress with no Saved stage (#150), and each job card names
the posting's site, "Greenhouse" or "Company Site" (#201).

## What Changes

- `core/stats.ts`: In progress counts in-progress and saved jobs; the Saved
  row is gone from Statistics. Queued and Needs you stay apart, as on the
  Auto Apply page.
- `core/job-format.ts`: `jobSite`, the web app's list (`frontend
  lib/job-source.ts`), only for http and https links; the card's last line
  reads "Posted today · Greenhouse".
- Tests: unit, the stand-in's history gains a saved and a started job, an
  e2e check of both, and the stack test's In progress count.

## Impact

- `desktop/src/core/{stats,job-format}.ts`, `desktop/src/renderer/app.ts`,
  tests, `desktop/CLAUDE.md`.
