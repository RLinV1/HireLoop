# 2026-12-23: iOS, Location, Role, Salary and Start Date filters

Branch `feat/ios-more-filters`, stacked on `feat/ios-company-logos`.

## What changed

- `DeckFilters.swift` matches the Android app's `DeckFilters.kt` (places,
  roles, `Pay`, start terms; `payUnits`, `withJobTypes`, `seasonLabel`;
  `FilterChoices`, `FilterLists`). The patterns are hand-written character
  checks, not regular expressions, so they read the same on every Swift
  version. `queryItems` is built step by step: one long `+` chain timed out
  the type checker.
- `HireLoopAPI.locations()`, `facets()` and their models.
- `AppModel.filterLists` (loaded once per sign-in when Filters opens; a
  late answer for a client that was signed out is dropped).
- Filters sheet: Location and Role (12 then Show all), Job Type dropping a
  pay that no longer fits, Salary (segmented Hourly/Yearly when both fit,
  then the presets, one at a time), Start Date.

## Security pass

- Codes, slugs, seasons and pay from the server or the phone's settings
  reach the query only through `decode`'s checks (`setFilters` re-decodes),
  and URLComponents encodes them. Labels are plain `Text`.

## Tests

- Core: `MoreFiltersTests` (6), 57 in all, run locally in Docker's
  `swift:6.0-noble`.
- UI (CI only): `testLocationFromTheServersListNarrowsTheDeck`,
  `testFullTimeOffersTheYearlyPresetsOnly`.

## Left

- The Jobs page's typed minimum and maximum pay (as on Android and desktop).
