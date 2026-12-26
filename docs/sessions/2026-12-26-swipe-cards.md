# Swipe deck redesign

## What changed
The website's Swipe page is now a stack of tall cards with the job's key
facts, drag stamps, a fly-off and round buttons
(`frontend/src/app/(seeker)/auto-apply/swipe/`). The chip list and the throw
direction are in `card.ts`, with tests.

## Why
The user found the old card boring, with no key information.

## Decisions
- A thrown card leaves the deck at once and is drawn as a copy for 300ms, so
  writes, Undo, refill and a fast second swipe work as before.
- The round buttons are plain buttons: `ui/button.tsx` does not allow a call
  site to change a button's size or shape.

- The card spans the page, since the user found too much white space around a
  narrow one. The room goes to the posting's own description, drawn by the job
  page's `JobDescription`.
- Alt+Left (the browser's Back) and a held arrow key used to skip jobs; now
  only a plain key press swipes.

## What is left
Seen with sample jobs in a static page at 1280x800, 390x844 and 375x667, not
in the running app. The drag and fly-off were not tried by hand. The phone
apps' own cards do not show the visa, years and level facts or the
description yet.
