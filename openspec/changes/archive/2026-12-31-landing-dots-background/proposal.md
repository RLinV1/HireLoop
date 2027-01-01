# A moving background behind the home page's loop

## Why

Raymond found that the white ground behind the loop makes the app seem empty, and asked for a dynamic three.js background in that section only.

## What Changes

- A fine grid of small grey dots fills the hero, edge to edge. A slow wave moves through it and tints the dots indigo. It fades out at the header and above the next section.
- The dots nearly vanish behind the headline, and none show inside the loop, so text stays readable.
- Safari's engine, reduced motion and slow devices get the same dots, standing still.

## Impact

- `frontend/src/app/(landing)/`, `frontend/docs/motion.md`
- No new dependency and no outbound call
