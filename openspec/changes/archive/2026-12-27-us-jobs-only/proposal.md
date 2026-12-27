## Why

HireLoop is for US jobs for now, yet about one in six open jobs is only in another country.

## What Changes

- A job whose every place is outside the US is left out, whichever source it comes from.
- Stored ones close in the next round, unless a user saved, applied to or made a document for them.
- "Mechanicsburg, PA, United States" and other US towns were read as places abroad: a state code was also looked up as a city name ("Pa" is Chongqing). They are now read as US places, so the rule does not drop them.

## Impact

- `backend/app/scripts/import_jobs.py`, `backend/app/scraper/worker.py`, `backend/app/services/location_resolver.py`
