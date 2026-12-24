## Why

Raymond asked (Dec 23) to keep the apps up to date with the main app. The
website's Tracker shows a saved job as In Progress with no Saved stage
(#150), and its job cards name the posting's site (#201); the iOS app did
neither.

## What Changes

- `Stats.inProgress` counts in-progress and saved jobs; the Saved row is
  gone. Queued and Needs you stay apart, as on the Auto Apply page.
- `JobFormat.site` with the web app's list (`frontend lib/job-source.ts`),
  for http and https links only; the card's last line reads
  "Posted today · Greenhouse".
- Tests: core, the stand-in's applications gain a saved and a started job,
  and the Statistics UI test checks In progress.

## Impact

- `ios/HireLoopCore/Sources/HireLoopCore/{Stats,JobFormat}.swift`,
  `ios/HireLoop/StatsView.swift`, `ios/e2e/fake_server.py`, tests,
  `ios/CLAUDE.md`.
