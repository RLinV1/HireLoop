## Why

The Android app's deck takes all of the Jobs page's filters (Location,
Role, Salary presets and Start Date); the iOS app offered only Workplace,
Job Type, Experience and Sponsors Visas. The desktop app gets the same
groups in #246.

## What Changes

- `HireLoopCore/DeckFilters.swift` follows the Android app's: places,
  roles, pay (`Pay`), start terms, with the API's patterns and caps checked
  on decode; `payUnits`, `withJobTypes`, labels; `FilterChoices` (busiest
  first, a state named with its country, the first 12 then Show all, a
  picked value always shown) and `FilterLists`.
- `HireLoopAPI.locations()` and `facets()`, dropping values the API
  wouldn't take back; their models.
- `AppModel.loadFilterLists` (once per sign-in, Try again on a failure,
  dropped at sign-out) and the Filters sheet's new sections.
- Stand-in: places, roles and a season on its postings, the two routes and
  their filtering. 6 core tests, 2 UI tests.

## Impact

- `ios/HireLoopCore/Sources/HireLoopCore/{DeckFilters,HireLoopAPI,Models}.swift`,
  `ios/HireLoop/{AppModel,SwipeView}.swift`, `ios/e2e/fake_server.py`,
  tests, `ios/CLAUDE.md`, `ios/README.md`. Filters saved by the older app
  still read.
