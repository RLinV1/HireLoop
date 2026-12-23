# 2026-12-23: Android, Salary, Start Date and Auto Apply filters on the deck

Branch `feat/android-pay-start-filters`, stacked on `feat/android-location-role-filters`. Round 7.

## What changed

- `DeckFilters`: `pay` (`min_pay`, `pay_per`), `startTerms` (`start_term`), `autoApply` (`auto_apply=true`). `payUnits` follows the Jobs page's `PAID_BY`; `withJobTypes` drops a pay in a unit the new job types aren't paid in. `Pay.label` reads as the Jobs page's presets ("$25+/hr", "$120k+/yr").
- `HireLoopApi.facets()` replaces `roles()`: one `GET /jobs/facets` call gives the roles and the Start Date seasons.
- Filters dialog: Salary (Hourly or Yearly, then the presets), Start Date ("No start dates in the feed yet." when the server lists none), Auto Apply Supported.

## Security pass

A saved pay must be a whole number from 1 to the API's 10,000,000 cap with a unit of hour or year, and a season must match the API's `SeasonKey`, so nothing from settings or the server reaches the URL unchecked; values go through OkHttp's encoding, and labels are plain text. Nothing found.

## Tests

- `core`: `PayAndSeasonFiltersTest` (query, saving, refused values, the 12-season cap, pay units, labels), `HireLoopApiTest` (facets and the query).
- Emulator: `SwipeTest.aYearlyMinimumPayLeavesNoSeededPosting`, `SwipeTest.autoApplySupportedDealsWhatTheServerSays`.

## Left

- The Jobs page's typed minimum and maximum pay (`android/CLAUDE.md`, Open).
