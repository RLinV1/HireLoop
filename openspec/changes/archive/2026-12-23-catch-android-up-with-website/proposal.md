## Why

Raymond asked (Dec 23) to keep the apps up to date with the main app. The
website's Tracker shows a saved job as In Progress with no Saved stage
(#150; its session note left "The Android app's Statistics still counts
Saved on its own"), and its job cards name the posting's site (#201).

## What Changes

- `Stats.inProgress` counts in-progress and saved jobs; the Saved row is
  gone. Queued and Needs you stay apart, as on the Auto Apply page.
- `JobFormat.site` with the web app's list (`frontend lib/job-source.ts`),
  for http and https links only; the card's last line reads
  "Posted 3 days ago · Greenhouse".
- Core tests for both. The same change is in the desktop (#250) and iOS
  (#251) apps.

## Impact

- `android/core/src/main/kotlin/.../{Stats,JobFormat}.kt`,
  `android/app/.../ui/StatsScreen.kt`, core tests, `android/CLAUDE.md`.
