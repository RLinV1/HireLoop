## Why

Raymond asked for the job-site list on `/demo` to be "a scrolling bar", and
for reviews on that page "as a placeholder".

## What Changes

- "Which job sites it works on" is now a bar of cards that drifts sideways,
  each card with a coloured status badge (checked live, partly, practice
  pages, best effort). It pauses under the pointer; with reduced motion it
  stands still and scrolls by hand.
- A "What people say" section with three placeholder reviews. Each card says
  "Example review" and names no one ("Sample user, ..."). `REVIEWS_SHOWN`
  turns the section off; `REVIEWS` is where real quotes go.

## Impact

- `frontend/src/app/(landing)/demo/page.tsx`, `landing.css`.
