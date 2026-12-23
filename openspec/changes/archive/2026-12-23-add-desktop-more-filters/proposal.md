## Why

The Android app's deck takes all of the Jobs page's filters (Location, Role,
Salary presets and Start Date, #235 and #237); the desktop app offered only
Workplace, Job Type, Experience and Sponsors Visas.

## What Changes

- `core/deck-filters.ts`: places, roles, pay and start terms, with the API's
  patterns and caps, `payUnits`/`withJobTypes`, labels, and the choice
  helpers (busiest first, a state named with its country, the first 12
  then Show all, a picked value always shown).
- `HireLoopApi.filterOptions()` reads `GET /jobs/locations` and
  `GET /jobs/facets`; a new `hireloop:filter-options` channel.
- The Filters panel: Location, Role, Salary (Hourly or Yearly, as a radio
  pair, then the presets), Start Date; Loading and Try again.
- Stand-in: places, roles, pay and seasons on its jobs, the two routes.
  Tests: unit, an end-to-end test, a real-stack check.

## Impact

- `desktop/src/core/deck-filters.ts`, `api.ts`, `src/main/main.ts`,
  `src/main/settings.ts`, `src/shared/ipc.ts`, `src/preload/preload.ts`,
  `src/renderer/app.ts`, `styles.css`, tests, `desktop/CLAUDE.md`,
  `desktop/README.md`. Saved filters from the older app still read.
