## Why

The running app misread some postings: "Co-ops" titles were not internships,
"In-Office" showed as a job's place, the years of experience were said twice,
and an office code such as "PL-Warsaw-Lixa C" showed as written.

## What Changes

- A plural "Co-ops" title reads as an internship, as "Co-op" does.
- The Jobs API sends no location when the stored one is only a work model.
- The job's page adds no "N+ years" line when a requirement already states N.
- An office code (country, city, site) shows its city.

Not changed: a posting open to every level ("0-10+ years, including Senior and
Staff") keeps the level New Grad. A job holds one level, a new grad may apply,
and labelling it Experienced would hide it from Entry Level / New Grad.

## Capabilities

### New Capabilities

- `job-reading`: what HireLoop reads from a posting and shows.

### Modified Capabilities

## Impact

`scraper/`, `backend/app/queries/jobs/listings.py`,
`backend/app/services/location_resolver.py`, the job's page. No migration.
