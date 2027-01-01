# Jobs near a city (2027-01-01)

Raymond asked why New York software jobs were so few, then for a location with a
radius: "like new york city + 200 miles".

## What changed

- The Location menu and All Filters have **Near a City**: a US city and 10, 25, 50,
  100 or 200 miles. `GET /jobs` and every route that shares its filters take
  `?near=` and `?miles=`.
- `backend/data/us_city_points.tsv` holds where 17,113 US towns are (GeoNames).

## Decisions

- No database change: city names are matched, not coordinates
  (`docs/search.md`, "Near a City").
- Near a City and the ticked states are one filter; a job matching either is kept.
- The apps were left alone: web first, ports later (Raymond, 2026-12-31).

## Checked

- On the public snapshot of 3,092 jobs: New York State alone has 218; within 200 miles of
  New York City there are 383. Software jobs go from 15 within 10 miles to 30
  within 200. These counts come from the same rules run in Python.
- The picker in a browser, on a computer and at phone width, with sample cities.

## Left

- Not run against a real Postgres locally. The stack check on GitHub asks for a
  count near New York.
- The website's dev server answered 404 for every page here on Windows (Next 16.5.1, "do not
  match any complete route") until `deprecated.looseRouteMatching` was set. It was set for the
  check only and is not in this change.
- The choice is not saved with Job Preferences.
