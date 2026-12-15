## Why

On the landing page, the "With HireLoop" card has a dashed arrow from Track back
to Resume. Its line was one wide curve that turned upward only at the very end,
so it ran into the side of the arrowhead and looked broken.

## What Changes

- The line drops down from Track, runs straight across with rounded corners and
  goes straight up into the arrowhead under Resume.
- The arrowhead's point is rounded.

No behavior changes, so there is no spec delta.

## Impact

- `frontend/src/app/(landing)/loop-sections.tsx`
