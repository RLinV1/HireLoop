# 2026-12-23: Android, Location and Role filters on the deck

Branch `feat/android-location-role-filters`, stacked on `fix/android-swipes-in-order`. Round 6.

## What changed

- `DeckFilters`: `places` (`location=`) and `roles` (`role=`), checked against the API's `PlaceCode` and `RoleSlug` patterns and its 60-each caps, on save and on read.
- `HireLoopApi.locations()` (`GET /jobs/locations`) and `roles()` (`GET /jobs/facets`' `role`).
- `FilterChoices`: busiest first, a state named "California, US", the first 12 then Show all, and a picked choice always shown (by its code if the server no longer lists it).
- Filters dialog: Location and Role groups, loaded once per sign-in when it first opens, with Try again on a failure.

## Security pass

Codes and slugs from the server or settings reach the URL only after the API's own patterns pass, and through OkHttp's encoding; labels are shown as plain text. Nothing found.

## Tests

- `core`: `DeckFiltersTest` (query, saving, refused values, caps), `FilterChoicesTest`, `HireLoopApiTest` (the two routes and the query).
- Emulator: `SwipeTest.locationFromTheServersListNarrowsTheDeck`.

## Left

- Pay and Start Date filters (`android/CLAUDE.md`, Open).
