# Jobs near a city (2027-01-01)

Raymond asked why New York software jobs were so few, then for a location with a
radius: "like new york city + 200 miles".

## What changed

- Location is now **State, City and Distance** in the Location menu and All Filters: up
  to 10 US cities with one distance, City Only or 10, 25, 50, 100 or 200 miles.
  `GET /jobs` and every route that shares its filters take `?near=` and `?miles=`.
- `backend/data/us_city_points.tsv` holds where 17,113 US towns are (GeoNames).

## Decisions

- No database change: city names are matched, not coordinates
  (`docs/search.md`, "City and Distance").
- New York State is general and New York City specific (Raymond): picking a city takes
  off its state, ticking the state takes off the city. Picks in different places add up.
- The apps were left alone: web first, ports later (Raymond, 2026-12-31).

## Checked

- On a real Postgres 16, a throwaway one, with the public snapshot's 3,092 jobs and the
  app's own count and list code: New York City only 168, 25 miles 198, 200 miles 399;
  Boston 25 miles 99; both cities at 25 miles 278. The slowest took 0.43 s. Counts
  include remote jobs that name no place.
- The picker in a browser, on a computer and at phone width, with sample cities.

## Left

- The website's dev server answered 404 for every page here on Windows (Next 16.5.1, "do not
  match any complete route") until `deprecated.looseRouteMatching` was set. It was set for the
  check only and is not in this change.
- The choice is not saved with Job Preferences.
