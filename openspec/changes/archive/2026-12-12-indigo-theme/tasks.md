## 1. Colours

- [x] 1.1 Move the brand tokens to indigo and shift every violet tint by OKLCH hue
- [x] 1.2 Move `--color-advanced` to sky so it stays apart from the brand
- [x] 1.3 Shift the landing art, the logo, the extension panel and popup, the store-asset script and the job alert email
- [x] 1.4 Rebuild the favicon and the extension icons (`npm run favicon`)
- [x] 1.5 Recolour the store art, the share card, the notifications image and the demo poster and video with a LUT of the same hue shift

## 2. Docs and checks

- [x] 2.1 Re-measure the contrast notes in `tokens.css`; say indigo in comments and `frontend/docs/design.md`
- [x] 2.2 Note the retone rule in `frontend/src/shared-ui/CLAUDE.md`
- [x] 2.3 Session note in `docs/sessions/`
- [x] 2.4 Typecheck, ESLint, `npm test`, `npm run build` in `frontend/`; `node --check` on the extension's scripts
