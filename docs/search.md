# Search and role resolution

How the Jobs page's search reads a query, and the short list of job roles every
scraped posting is resolved to. The migrations are the source of truth for the
schema; the code is `backend/app/services/role_resolver.py`,
`company_resolver.py` and `backend/app/queries/jobs/search.py`.

## What a search is

Search combines three signals, all in Postgres:

| Signal | Answers | How |
|---|---|---|
| **Role** | "swe intern", "data scientist" | Postings tagged with a role from the short list (`job_role_tags`), or whose title says it |
| **Keyword** | "react", "kubernetes" | `job_postings.fts`, the full-text column |
| **Company** | "stripe", "jane street" | Whole company names, with typo correction |

The role list navigates and filters the board; it is not the whole search. "Stripe"
or "React" names no role and must still find jobs. Embeddings are **not** part of
search: they would cost a model call per query. Meaning-based ranking belongs to
matching and recommendations (`backend/app/services/matching/CLAUDE.md`). A search
filters; results are newest first, within the Jobs page's last two weeks
(`docs/job-pipeline.md`).

## Roles: a short, flat, hand-curated list

A flat list of about 70 job titles ("Software Engineer", "Data Scientist",
"Nurse", "Attorney", "Customer Service Representative"), for every major and for the
store, office and service jobs the public lists hold. It lives **in the database,
seeded by an Alembic migration**, so the tags written by the import, the user's
picks and the filter options all point at the same rows and the tags have foreign
keys.

```
job_roles      (slug PRIMARY KEY, name UNIQUE, sort_order)
job_role_tags  (job_id → job_postings ON DELETE CASCADE,
                role_slug → job_roles ON DELETE RESTRICT, PRIMARY KEY (job_id, role_slug))
```

- **The key is a readable slug** (`software_engineer`), used in `?role=`. **A slug
  never changes once shipped.** Renaming what people see changes `name`.
- RLS is enabled on both tables with no policies, as for every new table.
- **Pickers list Software Engineer first, then the roles with the most open postings**, Other last
  (`role_options` in `queries/jobs/facets.py`), equal counts A to Z. The website and the
  phone apps keep the API's order and never sort again. Nothing reads `sort_order` now.
- Changing the list is a migration. Removing a role needs the tags deleted first,
  because RESTRICT blocks it while any posting or user pick uses it.
- **Aliases live in Python** (`ALIASES` in `role_resolver.py`), not a table. Fixing an
  alias needs no migration: the next import applies it.
- A flat list is deliberate: no tree, no `ltree`. If grouping is needed for the UI,
  add a plain `family` column. O*NET is far bigger than a board this size needs.

## Resolving a title to roles

`role_resolver.py` is pure: no database, no network. It reads **the title only,
never the description**, which names other roles ("you'll work with product
managers"). It matches **whole words in a row, never substrings** ("sales" is not in
"salesforce developer"; "intern" is not in "internal").

1. **Split into words.** Fold accents, lowercase, keep runs of letters and digits.
2. **Normalize word forms** with one small table (`WORD_FORMS`): `engineering` →
   `engineer`, `sw` → `software`, `dev` → `developer`, `fullstack` → `full stack`.
   Aliases pass through the same table. **Only a person's forms, never a process:**
   mapping `development` → `developer` tagged "Graduate Development Program" as
   software, so "software development" and "business development" are aliases
   instead.
3. **Look up phrases, longest first.** At each word, try the longest alias that could
   start there, then shorter ones. A match records its slug and uses its words.
4. **Outright roles win** (`OUTRIGHT`): product manager, product designer, graphic
   designer, industrial designer, project manager, marketing, sales, recruiter,
   HR specialist, teacher, store manager, real estate agent, and most roles outside
   engineering (attorney, customer service, retail). If one matched, the
   other roles drop ("Technical Recruiter, Software Engineering" is a recruiter job).
   Their aliases name the job, never only its field.
5. **Tag every role left.** If none matched, a word for the job's field gives the role
   (`FIELDS`): "Retail Team Member" is retail. Only then, so "Software Engineer, Legal"
   stays software alone. No field either: a broad word (`BROAD`), so a bare
   "Engineer" is General Engineer and "Analyst I" a Business Analyst. A search uses
   neither.
6. **Every job gets a role** (Raymond's call, 2026-12-28). `resolve` returns nothing for
   "Team Member" or "Intern"; the import calls `categorize`, which files them under
   `other`. Pickers list Other last, and the word is no alias. On 2026-12-28, 22% of the
   live site's visible jobs had no role; these words leave under 5% in Other.

Noise words ("intern", "summer", "2027") start no alias, so the walk passes over them
with no stop list.

The dictionary is built once from `ALIASES` plus each role's own `name`:

- **Every alias belongs to exactly one role.** Building fails if two roles claim the
  same phrase, so a duplicate cannot silently pick a winner.
- **Reordered titles get their own alias** ("engineer data"). Matching the words
  anywhere in the title was tried and rejected: it paired words from different parts
  ("Value Engineering" in an AI consulting title became ML Engineer).
- **`NOT_ROLES`** lists phrases that look like a role and are not ("Research Park",
  "Hardware-In-The-Loop"): they use up their words and tag nothing.
- **Every slug must exist in `job_roles`.** The import checks this when it builds the
  resolver, so a typo fails the run instead of writing a tag the foreign key rejects.

**Precision over recall.** A wrong tag puts a job in a filter where it does not
belong, which the user sees. A missing tag only means the job is found by keyword
instead. When in doubt between two roles, leave the tag off, and put a word that
only hints at the work in `BROAD`, never in `ALIASES`. `tests/test_role_resolver.py` holds the
cases and a coverage floor on a feed snapshot.

### In the import

`import_jobs.py` resolves each distinct title once, and after the upsert brings each
job's `job_role_tags` in line (insert missing, delete stale). Every listed job is
re-resolved on every run, so a new alias reaches every job on the next import with
no backfill. A board that has not changed is not imported again, so the `jobs` service
also files every listed job again when it starts (`retag`): 347 live jobs had waited for
that. **Titles that resolve to nothing go into the import report**: reading
that list is how the alias list grows, and every alias added also improves search.
Jobs a user added by link are untouched.

## The query

`GET /jobs` takes `?role=` (repeatable; any of them) and `?q=`. `?q=` is read in
parts (`read_search`):

0. **The companies it names** (`company_resolver.py`), first, so a name keeps its
   words: "Bedrock Robotics" is that company, not the robotics role. Whole names,
   longest first, never a substring ("data engineer" is not Datadog). A job must be at
   one of them. After roles and facts take their words, a typo in what is left is
   corrected to the one whole name close to it (`difflib`, ratio at least 0.8, five
   letters or more, exactly one close name): "strpe" is Stripe, while "data" or
   "react" stay words. The names are `SELECT DISTINCT company_name` over listed jobs,
   held in memory and refreshed every five minutes (`COMPANY_TTL`). A one-word name
   that is a search's own word ("intern", "remote") is skipped. **No trigram short
   forms**: they came out as six "… Space" companies for "spacx" and flooded
   searches. A partial name is found in part 3.
1. **The roles it names.** The same resolver reads the query (`read_query`), so "swe"
   finds `software_engineer`. Each role found narrows to jobs tagged with it **or
   whose title says the phrases that named it**. The title match exists because the
   longest alias takes a title's words: "Embedded Software Engineer" is
   `embedded_engineer` alone, and a search for "software" missed such titles. It uses
   a regex over the title (`title_pattern`: the phrase's words in order, whole words,
   any spelling `WORD_FORMS` gives), not the stemmed `fts`, whose stemmer makes
   "developer" and "development" one word. A query, unlike a title, is
   **typo-corrected** first: a word of five or more letters in no alias becomes the
   nearest alias word (ratio at least 0.8). Titles are never corrected, since a guess
   there would be a stored tag. A corrected word counts as used only if it completed
   an alias. It returns the leftover words for part 3.
2. **The facts it names that have columns** (`query_facts`): "intern", "internship",
   "co-op" are the `student` level; "new grad", "early career", "entry level" are
   `new_grad`; "remote", "hybrid", "onsite" are the work style; "summer 2027" (a month
   also works: "january 2027" is Winter) a start season, and a bare "2027" any start
   that year. A misspelt month or season beside a year is corrected the same way.
   They are read from **the whole query**, so "marketing intern" is the marketing role
   *and* internships. Each narrows its own column beside the filter row's, so a
   search's "remote" with a ticked Hybrid finds nothing. `/search` shows each as a
   chip (`GET /jobs/search-facts`), and a chip's cross removes it from the search.
   Like every filter, each hides a job that does not state the fact. **A start term and
   "remote" also match the title** (`in_title`), never the description, whose
   "graduating in 2027" and "not remote" are noise.
3. **Every other word, one at a time**, must be in the job's text
   (`fts @@ plainto_tsquery('english', word)`, stemmed) **or** its company's name
   (`ILIKE`). Word by word, so "stripe intern" finds Stripe by name. A stop word makes
   an empty query and is passed over.

So "swe intern stripe" is software engineer internships at Stripe.

## `fts`

The title outweighs the description: the generated column is `setweight(title, 'A') ||
setweight(description, 'D')`, with a GIN index. Matching's skill overlap uses `@@`,
which ignores weights.

## Why not something else

- **Elasticsearch, Typesense, Algolia.** At thousands to hundreds of thousands of
  jobs, Postgres with GIN indexes answers in milliseconds, and another engine is
  another service and another copy to keep in sync with every import.
- **The role list as a frontend constant or JSON file.** Two copies, no foreign key.
- **Resolving with embeddings.** A possible fallback for titles no alias catches, but
  its mistakes are harder to see than a missing alias.

## Still open

- Typeahead: one endpoint suggesting roles and companies as the user types.
- Roles for jobs a user added by link (the form picks them, or the resolver runs at
  create).
- Symbols: the `english` parser reads "C++" and "C#" as "c". Searching for them needs
  a title `ILIKE` fallback or another parser.
- A title trigram index if the title-match cost grows with the feed.

## Postings that don't say

A filter lists only postings that state one of the picks. With **every option
picked** it narrows nothing, so postings that don't state it are listed too
(the user's call, 2026-12-24): more than half state no workplace, and picking
On-Site, Hybrid and Remote used to hide them all. Workplace, Job Type,
Experience Level and Job Site in `matching()` (`queries/jobs/filters.py`),
Start Date in `every_season` (`search.py`), against the seasons on offer
(when only one is, picking it stays strict).
Visa and Auto Apply are one switch each, so they stay strict. The card says
"Workplace not listed".

## City and Distance

`?near=New York, NY&miles=25` keeps jobs within 0 (City Only) to 200 miles of a US
city. `near` repeats, up to 10 cities, with one distance for all. It is one
Location filter with `?location=`: a job matching either is kept. On the website
the specific pick wins: picking a city takes off its state and the United States,
and ticking a state takes off its cities (`pickCities`, `pickPlaces` in
`jobs/filter-query.ts`).

- **No column and no migration.** The API works out which cities are within the
  distance (`services/near_city.py`) and matches their names against the job's
  `location_label`, or `location_raw` when the label is null (the posting
  already said it well). Extra text after "City, ST" is left out first
  (`CITY_TRAILER`): "Rochester, NY, US, 14623" reads as Rochester, NY.
- **The points** are `backend/data/us_city_points.tsv`: 17,113 US towns of 1,000
  people or more, from GeoNames (CC BY 4.0; keep its first line). Build it with
  `scripts/build_geonames.py`, never by hand. The 15,000-people list the
  resolver reads missed suburbs full of offices, such as Armonk and Tarrytown.
- **Kept though it can't be measured:** a job in a picked city's own state that
  names no city there ("New York", or a state spelled out, "Riverhead, New York"), and a remote job that names no place.
- **Left out:** a job in a neighboring state that names only the state, and a town
  the list lacks.
- **Cast the cities to `text[]`.** Postgres has no `text[] && varchar[]`, and the
  unit tests have no Postgres to say so. `selfhost/smoke_test.py` asks for a
  count near New York for that reason.

## Job Site

A job's **site** is where its application link goes, worked out in SQL at query
time (`SITE`, `queries/jobs/filters.py`), never stored:

1. the hiring system of a company job board that lists it (`job_sources` joined
   to `scraper_schedules.ats`; `jibe` reads as iCIMS), else
2. the link's host, exactly or as a subdomain, never a substring
   (`app/services/job_sites.py`, built on `auto_apply/hosts.py`), else
3. `greenhouse` for a company's own page with `?gh_jid=` (`GH_JID_URL_PATTERN`,
   `auto_apply/hosts.py`), else
4. `company` (Company Site).

A link that two systems' company job boards list takes the first key in the
alphabet (`min(ats)`), not the newest read.

`job_postings.source` adds where it was found (`simplify`, `speedyapply`, `coawp`, `careerkernel`, `jobright`).
`GET /jobs` sends both; the frontend names them (`lib/job-source.ts`,
"Simplify · Paylocity", or "Company Job Board · Greenhouse" with no source).

- **`?job_site=`** (repeatable) is the one Job Site filter: Simplify,
  SpeedyApply, coawp, CareerKernel and Jobright beside the hiring systems and `company`, any of the picks. The
  separate Source filter went the day it came (the user's call, 2026-12-24).
  `boards` still works in the address but is not offered. Unknown keys are 422.
- **Settings > Job Preferences > Job Sources** stores what the user turned *off*
  (`applicant_preferences.hidden_job_sites`), so a new source is on for
  everybody. It holds sources only (the user's call, 2026-12-24): hiring
  systems were on offer for a day, and one saved then is ignored
  (`known_sources`). The server
  applies it for a signed-in applicant to `GET /jobs`, `/jobs/count`,
  Best Match, Home, job alerts and auto apply's matches. Never to jobs named by
  id (the Tracker's and the queue's scores) or a job's own page.
- **A `?job_site=` pick wins** over the setting for that view.
- `PUT .../preferences` without `hidden_job_sites` keeps what is saved
  (onboarding sends none). Hiding every source is refused.
- While the setting applies and hides a source, the empty Jobs page and a
  company's page say so. The company directory's counts stay global.
- **Cost:** the site is read per row only when a filter asks
  for it, one indexed `job_sources(apply_url)` probe and at most one regular
  expression or two; a feed page also reads it for its own rows. Measured on
  real data with a site filter: a full count about 0.15 s warm, a feed page
  1 ms, so no stored column.

## The company directory

`GET /companies` groups the Jobs page's postings by the folded company name
(`briefs.company_key`), which only Python can compute, so
`queries/companies.py` reads every (name, logo, domain) group once and keeps
it until the postings change (`kept_options`). Search, sort and paging run on
that list, which can be an hour behind when a posting only ages out. A name
with no Latin letters or digits folds to nothing or to a legal ending alone
and is left out. `GET /jobs?company={key}` matches the key's spellings exactly.
