## Why

Raymond wants HireLoop's look revamped in indigo. The brand has been violet
(`#6d3fd8`) since KAN-140, with lavender tints on the rail, chips and
badges. A Codex agent started a redesign on his PC that never reached
GitHub, so this change makes the indigo move from `main`.

## What Changes

- The brand is indigo `#4f46e5` (Tailwind's indigo-600), with hover
  `#4338ca` and active `#3730a3`. White on it is 6.29:1 (6.26:1 before).
- Every violet tint and accent moves with it: each keeps its OKLCH
  lightness and chroma and takes indigo's hue at that lightness, so the
  contrast notes in `tokens.css` hold (re-measured where a note quotes a
  number). This covers the web app's tokens, the landing pages' art, the
  Chrome extension's side panel and review, the logo and app icon (favicon
  and extension icons rebuilt), the job alert email and the store-asset
  script.
  The store art, share card, notifications image and demo poster and
  video are recoloured in place with a 3D LUT of the same hue shift.
- `--color-advanced` (the late "in flight" stage on the company side) moves
  from `#2f5fd6` to sky `#0369a1`, tint `#e0f2fe`: the old blue sat 13 OKLCH
  degrees from indigo and its tint all but matched `--color-brand-tint`.
- Comments and `frontend/docs/design.md` say indigo where they describe
  today's colour; notes that record history keep their old hexes.
- Unchanged on purpose: the resume builder's purple accent option (a choice
  the user makes for their resume), Workable's logo, and the pink and blue
  stops in multi-hue gradients.

## Capabilities

None: a colour change with no behaviour change (`skip_specs: true`).

## Impact

`frontend/src/shared-ui/tokens.css`, `globals.css`, landing art, a few
components' comments, `frontend/public/hireloop-*.svg`, the favicon,
`extension/` CSS, icons and store art, `frontend/public/` images and demo video, `backend/app/services/job_alerts.py` (inline
email colours only). No API, schema or behaviour change.
