# 2026-12-12: Next.js security upgrade

## What changed

- `next` and `eslint-config-next` 16.3.3 to 16.5.1; `source-map-js` updated
  in the lockfile by `npm audit fix`.

## Why

CI's npm audit (added with the AWS deploy change) reported critical Next.js
advisories, including remote code execution in Image Optimization with SVG
files and in `next/og`. 16.5.1 is the fix npm audit names.

## Checks

`npm run lint`, `npm run typecheck`, `npm test` (306 pass), `next build`,
and `npm audit --omit=dev` (0 vulnerabilities) all pass locally.

## What is left

Dev-only dependencies still report advisories in `npm audit` without
`--omit=dev`; they don't ship in the app.
