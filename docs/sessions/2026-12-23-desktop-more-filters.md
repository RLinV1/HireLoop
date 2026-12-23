# 2026-12-23: desktop, Location, Role, Salary and Start Date filters

Branch `feat/desktop-more-filters`, stacked on `feat/desktop-company-logos`.

## What changed

- `src/core/deck-filters.ts` follows the Android app's `DeckFilters.kt`:
  places (`location`), roles (`role`), pay (`min_pay`, `pay_per`), start
  terms (`start_term`), checked against the API's `PlaceCode`, `RoleSlug`
  and `SeasonKey` patterns and caps; `payUnits`, `withJobTypes`,
  `payLabel`, `seasonLabel`; `placeChoices`, `roleChoices`,
  `seasonChoices`, `shownChoices` (12, then Show all).
- `HireLoopApi.filterOptions()`; IPC `hireloop:filter-options`.
- Filters panel: the new groups. Hourly/Yearly is a radio pair
  (`role=radio`, `aria-checked`), not a pressed chip, since one of the two
  is always picked. Each group is a labelled `role=group`.

## Security pass

- Values from the server and from settings reach the query only after the
  API's patterns pass (`cleanFilters` in the main process on every
  `matches` and save; the choice helpers on read). Labels are set as text.
- The two routes go with the bearer token like every other API call (the
  real routes don't need it, but the client is the same).

## Tests

- Unit: 63 (the filters file rewritten, the filter options route).
- e2e (stand-in): Location with Show all and a state's country, Role,
  Salary yearly then internship dropping it, Start Date, kept for the next
  launch. 15 pass locally on Linux.
- Stack: the panel lists the seeded places and roles.

## Left

- The Jobs page's typed minimum and maximum pay (as on Android).
- iOS has none of the new groups yet.
