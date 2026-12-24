## Why

The person asked for a directory of companies with open jobs, where a company
opens to its openings, and for connections to contact on every job posting
and company: "the main point is hireloop should show linkedin connections to
contact for each job posting/company". Possible Connections showed only after
applying, inside a tab.

## What Changes

- `GET /companies`, `GET /companies/{key}` and
  `GET /companies/{key}/connections`, read-only, no migration. `GET /jobs`
  takes `?company={key}`.
- Web: `/companies` and `/companies/[key]`, a Companies row in the rail, and
  the company name on a job page links to its company page.
- Possible Connections show before applying too, on the job page's Overview,
  the application page and the company page. The Company tab no longer holds
  them.
- HireLoop still never fetches LinkedIn, stores nothing about people and
  sends nothing.

## Capabilities

### New Capabilities

- `company-directory`: the companies with listed job postings and their pages.

### Modified Capabilities

- `job-connections`: shown at once; on the company page too.

## Impact

Backend `queries/companies.py`, `routers/companies.py`, `routers/jobs.py`,
`queries/jobs/filters.py`, `services/connections.py`; frontend companies
pages, job page, application page, rail.
