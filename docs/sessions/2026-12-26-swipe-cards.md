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

## What is left
Not seen in a browser. Check the fit at 1280x800 and on a phone, the drag
and fly-off, and the dark theme.
