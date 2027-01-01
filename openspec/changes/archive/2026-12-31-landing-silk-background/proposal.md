# A moving background behind the home page's loop

## Why

Raymond found that the white ground behind the loop makes the app seem empty, and asked for a dynamic three.js background in that section only.

## What Changes

- Slow folds of silk in the loop's own colours move behind the hero, edge to edge, and lean with the mouse. They fade out at the header and above the next section.
- The folds go pale behind the headline, and the loop keeps a clean panel inside it, so text stays readable.
- Safari's engine, reduced motion and slow devices get a still blend of the same colours.

## Impact

- `frontend/src/app/(landing)/`, `frontend/docs/motion.md`
- No new dependency and no outbound call
