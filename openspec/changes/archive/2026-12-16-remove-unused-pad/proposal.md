## Why

`extension/src/content/options.js` defines a `pad` helper that nothing calls; dates are built in `formatDate` without it. Found as dead code in the 2026-12-16 audit.

## What Changes

- Remove the unused `pad` function from `options.js`.

## Impact

- No behavior change. Extension lint (38 files) and unit tests (279 pass) unchanged.
