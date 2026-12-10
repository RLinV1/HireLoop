# 2026-12-10: New HireLoop logo

## What changed

- New original logo: a loop arrow around a check mark (the application goes
  round the loop and comes back hired), beside "hireloop" in Figtree Bold.
  Brand violet `#6d3fd8` mark, ink word.
- `frontend/src/shared-ui/logo.tsx` draws it inline (no image files). The
  shared box is now 100 units tall (was 91) so the "p" descender fits; the
  mark is a 100-unit square. Size map: `bar`/`mark`/`wordmark` `h-7` (was
  `h-6.5`), `card` `h-[35px]` (was `h-8`), so the lockup stays about as tall
  on screen as before.
- `frontend/public/hireloop-icon.svg` replaces `workit-icon.svg` (white mark on
  a violet rounded square). `frontend/public/hireloop-logo.svg` is the lockup
  as a file; the README shows it.
- `npm run favicon` now writes both `src/app/favicon.ico` (16/32/48/256) and
  `extension/icons/icon{16,32,48,128}.png` from the icon SVG. All were
  regenerated.
- Docs: `frontend/docs/design.md` (Brand and icons), `frontend/CLAUDE.md`
  command table, footer comment.

## Decisions

- The word is Figtree Bold's own outlines (OFL), instantiated at wght 700 with
  fontTools, tracked -1.5%, no kerning pairs, shifted so the ink starts at x 1.
  To regenerate it, outline the text the same way and keep baseline 77.7.
- The mark, the icon SVG and the README SVG carry the same paths. Change all
  three together, then rerun `npm run favicon`.

## Left open

- `frontend/public/og-image.jpg` (the share card named in
  `src/lib/share-card.ts`) is not in the repo. A HireLoop share image could be
  made from `hireloop-logo.svg`.
- `frontend/package.json` is still named `workit`; that belongs to the code
  rename cleanup, not the logo.

## How to pick up

Look at `/design-kit/shell` in `npm run dev` to see every logo size.
