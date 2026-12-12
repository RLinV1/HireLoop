# 2026-12-12: Resume reading entries start collapsed

Raymond: "the work stuff should be automatically collapsed per section ...
by default the user can click to expand and fix it."

## What changed
- Onboarding's "Check what HireLoop found" step (`resume-step.tsx`,
  `Reading`) no longer passes `open` to `EntryRow`. Each work, school and
  project entry starts closed, like the Experiences page: title, dates,
  place and "No ..." badges show; a click opens details and bullets; the
  pencil still edits.

## Decisions
- Read "the work stuff" as the reading's entries in each section card, since
  that step says "Fix anything that is wrong". The Experiences page already
  opens rows closed. If he meant something else (for example the extension
  side panel's Filled list), that is a separate change.

## Left
- Nothing for this change.
