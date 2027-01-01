## Why

Location narrows by state or country only. Someone looking around New York City gets Buffalo and misses Jersey City and Stamford, so the list is short and partly wrong.

## What Changes

- The Location menu and All Filters get City and Distance beside the states: up to 10 US cities, alone or within 10, 25, 50, 100 or 200 miles.
- `GET /jobs` and the routes that share its filters take `near` and `miles`.
- A file of US town coordinates from GeoNames ships with the API. No database change and no new outbound call.

## Capabilities

### New Capabilities

- `job-location-filter`: which jobs the Location filter keeps around a city.

### Modified Capabilities

None.

## Impact

- `backend/app/services/near_city.py`, `backend/app/queries/jobs/filters.py`, `backend/app/routers/jobs.py`, `backend/scripts/build_geonames.py`, `backend/data/us_city_points.tsv`
- `frontend/src/app/(seeker)/jobs/`
- The phone apps do not offer it yet.
