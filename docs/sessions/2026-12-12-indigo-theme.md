# 2026-12-12: HireLoop goes indigo

Raymond asked to finish the UI redesign a Codex agent started, and said its
main idea is an indigo look. Codex's work was never pushed (no branch, PR or
commit on GitHub), so this change makes the indigo move from `main` instead.

## What changed
- Brand `#6d3fd8` to `#4f46e5` (indigo-600), hover `#4338ca`, active
  `#3730a3`, brand ink `#4338ca`.
- Every violet colour in the web app, landing art, extension, logo SVGs, the
  store-asset script and the job alert email shifted to indigo's hue at the
  same OKLCH lightness and chroma (a script did the mapping, so tints, the
  rail, chips, the streak ramp and the KPI chip moved together).
- `--color-advanced` to sky `#0369a1` / `#e0f2fe`, away from the brand.
- Favicon and extension icons rebuilt with `npm run favicon`.
- Comments and `frontend/docs/design.md` updated; the retone rule is in
  `frontend/src/shared-ui/CLAUDE.md`.

## Decisions
- Hue only, not a new layout: Raymond named the colour as the main idea.
- Indigo-600 for the brand, since it holds white text at AA (6.29:1) like
  the violet did, and its 50 to 950 steps match what the OKLCH shift gives.
- Left violet: the resume builder's purple accent (the user's own choice for
  their resume), Workable's logo, and the pink and blue gradient stops.

## Checks
- `frontend/`: typecheck, ESLint, `npm test` (306 pass), `npm run build`.
- Extension: `node --check` on every script. Its jsdom tests need the
  extension's dev dependencies, which were not installed here.
- No screenshots: the cloud machine had no browser.

## Left
- The store art, `og-image.jpg`, `notifications-handle.png`, the demo poster
  and the demo video were recoloured in place with a 3D LUT that applies the
  same OKLCH hue shift (ffmpeg `lut3d`), since there was no browser to rerun
  `extension/store/make-assets.mjs`. Rerunning that script, which now draws
  indigo, gives cleaner store art and share card when a browser is to hand.
- Look over the pages in a browser, above all the landing pages' art.
