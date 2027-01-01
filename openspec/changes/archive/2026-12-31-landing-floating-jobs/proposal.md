# Job postings float behind the home page's loop

## Why

Raymond found that the white ground behind the loop makes the app seem empty, and asked for a dynamic three.js background in that section only. He picked floating job postings from three mock-ups, after turning down folds of colour and a dot grid.

## What Changes

- The home page's first section stands on a light grey ground, and the inside of the loop stays white.
- Ten example job postings drift on both sides of the loop, near and far, and lean with the mouse.
- Safari's engine and reduced motion get the same postings, still. Phones get the ground alone.

## Impact

- `frontend/src/app/(landing)/`, `frontend/docs/motion.md`
- No new dependency. The logos use the page's existing favicon source
