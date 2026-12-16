## Why

The home page was redrawn twice (KAN-923 and the 2026-12-13 Orbit revamp). Each time the replaced sections stayed in `frontend/src/app/(landing)/`, unmounted: 26 files, their copy in `data.ts`, about 1,800 lines of `landing.css` and a few icon weights. Nothing imports them, so they only add to what a reader has to skip. Found as dead code in the 2026-12-16 audit; the owner asked for them to go.

## What Changes

- Delete the 26 landing files no page imports (the city hero, the hero board and tagline, the problems band, the product tour and accordion, the statement, the journey and hiring-systems sections, and their helpers).
- Delete the copy only those files read from `data.ts` (`whyExists`, `hiringSystemsSection`, `moreHiringSystems`, `streams`, `problems`, `control`, `journey`, the hero's rolling tagline) and `features` from `feature-data.ts`.
- Delete two unused scroll hooks from `scene-time.ts` and `TOUR_COVER_VH` from `layout-parts.tsx`.
- Delete the `landing.css` rules, keyframes and comments only those sections used.
- Drop the icon weights only those sections drew from `icon-weights.ts`.
- Fix comments that pointed at the deleted files.

## Impact

- No visible change: every deleted file was unmounted. `next build`, typecheck, lint and the frontend tests (364) pass.
