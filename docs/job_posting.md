# Job postings: schema design

Design rationale for the job tables. Alembic is the source of truth for what
the schema is; the models are in `backend/app/models/jobs.py`,
`job_roles.py` and `locations.py`. How jobs are scraped, imported and served
is in `job-pipeline.md`. How search reads a query is in `search.md`.

## One table, two kinds of job

`job_postings` holds one row per job. Almost every row is **scraped**: it has
no `company_id` and carries `company_name` and a unique `apply_url`. The
table can also hold a **company's own job** (`company_id` set), which needs a
description, type, level and work style. The business side of HireLoop is not
built, so in practice every row is scraped. Two CHECK constraints keep the
two kinds honest (`scraped_job_completed`, `company_job_complete`).

Fact columns, filled when the posting states them:

- `job_type`: `full_time`, `part_time`, `contract`, `internship`.
- `experience_level`: `student`, `new_grad`, `experienced`. An internship is
  a job type, and its level is `student`. Empty when neither the title nor the
  description states one (CareerKernel's full-time jobs).
- `work_style`: `remote`, `hybrid`, `onsite`.
- `min_years_experience`, `start_term` (an internship's start, such as
  "Summer 2027") and `sponsorship` (what the posting says about visas; null
  when it says nothing).
- `salary`, `salary_min`, `salary_max`, `salary_currency`, `salary_period`.
  Periods are `year`, `hour`, `week`, `month`: the scraper keeps the stated
  period and never turns a 12-week stipend into a yearly figure. With no pay
  stated, currency and period keep their defaults beside empty amounts, and
  `GET /jobs` reports neither (`queries/jobs/listings.py`, `to_listing`).
- `status` (`draft`, `published`, `paused`, `closed`), `posted_at`, `closes_at`, and
  `closed_reason` (why the feed import closed a scraped job; null while open).

Derived columns that nothing writes by hand:

- `fts`: a stored `tsvector` of the title (weight A) and description (weight
  D). Postgres keeps it current.
- `embedding`: a 768-dimension vector of the posting, used by Best Match.
  It has a half-precision HNSW index.
- `keywords` and `keywords_hash`: the (at most 20) keywords Tailor reads,
  extracted once per description. A new description hash makes them stale,
  and the feed import clears both when a description changes.

## Locations

A job can be offered in several places, so locations are rows, not columns.
Each place is one `job_locations` row of ISO codes: `country`, plus `state`
(`US-CA`) when known. A job in two cities has two rows. A job that names no
place has none.

- `location_raw` is the text as scraped. `location_label` is the card's tidy
  "San Francisco, CA". Both are display only. Filtering reads
  `job_locations`.
- The country has its own foreign key, because Postgres skips a composite
  foreign key when one of its columns is null.
- `ZZ` is a country code for a place outside the seeded list.
- A remote job with no place has no rows, and the location filter keeps it
  under every place.

## Roles

`job_roles` is a short, flat list keyed by `slug` (`software_engineer`),
seeded by migrations. The slug never changes once shipped; the name can.
`job_role_tags` joins a job to its roles (a job can have none, one or
several). A role cannot be deleted while any job uses it. What people type
instead of a role name (SWE, programmer) is resolved in
`backend/app/services/role_resolver.py`, not in a table. An earlier plan
for a role tree with `ltree` paths was dropped.

## Jobs a user added

A user can add a job from its application link (`POST /jobs/added-by-link`).
It is a row with `added_by_student` true. It holds that user's application,
but no feed lists it. If the scraper later finds the same link, the row
becomes an ordinary scraped job. See `adr/0008-unlisted-job-postings.md`.

## Rules

- `apply_url` is unique. It is how the import matches a scraped job on the
  next run.
- `form_url` is nullable and not unique: the direct iCIMS form a company's
  own job list names for a posting on its careers site. It never replaces
  `apply_url`. Auto Apply opens it when its host is a supported hiring
  system.
- Salary amounts are never negative, and `salary_min <= salary_max`.
- The feed's index (`job_postings_feed_idx`) covers only listed jobs:
  scraped, published, not added by a user. A query uses it only when its
  `WHERE` implies that condition (`services/postings.py`, `LISTED`).
- Authorization is in FastAPI. The tables have RLS on with no policies.

A job a user added or the extension tracked has no description and is not
on the Jobs page, so `GET /jobs/{id}` answers 404 for it. The application
page (`/applications/[jobId]`) must not read that 404 as "closed": the
tracker's `open` flag decides. Only `open: false` shows "This posting has
closed"; otherwise the Overview tab says HireLoop has no description and
links to the posting's apply link.
