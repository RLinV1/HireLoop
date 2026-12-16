# 2026-12-16: remove an unused helper from the extension

Found as dead code in the 2026-12-16 audit. Branch `chore/remove-unused-pad`.

`extension/src/content/options.js` had a `pad(n)` helper with no callers
(`profile.js` has its own local one, which stays). Removed it.

Checks: `npm run lint` (38 files pass), `npm test` (279 pass, 0 fail).
