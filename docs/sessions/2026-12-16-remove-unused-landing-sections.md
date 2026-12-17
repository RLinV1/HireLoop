# 2026-12-16: delete the landing sections the home page no longer draws

Raymond asked for this after the audit listed it. Branch
`chore/remove-unused-landing-sections`.

The KAN-923 and Orbit redesigns left their replaced sections in
`(landing)/`, unmounted. Deleted the 26 files nothing imports (found by
checking every import, repeating until no file was left unused), the copy
in `data.ts` and `feature-data.ts` that only they read, two unused hooks in
`scene-time.ts`, `TOUR_COVER_VH`, and the `landing.css` rules, keyframes
and comments only they used (checked against `origin/main`: each class was
used only by a deleted file). The Lenis classes stay; the library sets them.
`icon-weights.ts` lost six weights only those sections drew, as its test
asked.

`frontend/CLAUDE.md` now says a replaced landing section is deleted, not
kept unmounted.

Checks: `npm run typecheck`, `npx eslint src`, `npm test` (364 pass),
`npm run build` (passes).
