# Remove Saved from the Tracker

## Why

The board had six columns and the user found it too much. Saved and In
Progress both mean "not applied yet", so two columns said one thing. Jobs in
Auto Apply were on neither, so a job being filled was missing from the board.

## What Changes

- The Tracker has no Saved stage. In Progress is every job not applied to yet:
  saved, started with the extension, or in Auto Apply.
- The same holds for the stage filter, the stage menu, the card's steps, the
  timeline, Home's number tile and the pictures on the landing page.
- The API keeps its stages as they are: saving a job, Auto Apply's queue and
  Remove still read them. No migration.

## Impact

- `frontend/src/app/(seeker)/applications/`, `tracker.ts`, `stage-colors.ts`,
  `home/`, `(landing)/`
- Specs `tracker-board` and `extension-autofill`
