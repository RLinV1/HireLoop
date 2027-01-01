# Models

Decisions in this folder and the failure each one prevents. Loaded on top of
`../../CLAUDE.md` (the Python API) and the repo root's. Read it before adding
or editing a model.

The model files hold the tables and `dto.py` holds the enums. **Alembic is the
source of truth for the schema.** This file holds rationale and invariants and
does not list columns: a second copy of a column list drifts. Read the model
file for columns, and `../../alembic/CLAUDE.md` before writing a migration.

## Layout rules

- **There is exactly one `Base`, in `app/db.py`.** Never write `class
  Base(DeclarativeBase)` here. Each one makes its own `MetaData`, and
  `alembic/env.py` reads only `app.db`'s, so autogenerate would not see a table
  on another base and would propose dropping it. Import as `app.`, never
  `backend.`: both spellings resolving gives two modules and two `Base`s.
- **`__init__.py` imports every module here with `pkgutil`.** A new model file
  is registered without being listed. So every `.py` file here is imported at
  startup: a scratch file that raises breaks the app and Alembic. Keep non-model
  code (resolvers, services) out of this folder. Nothing is re-exported: import
  from the module (`from app.models.jobs import Job_Post`). The `noqa` on the
  import in `env.py` is load-bearing.
- **`BaseModel` and `Profile` are `__abstract__`.** Each concrete subclass gets
  its own copy of their columns. Never give an abstract class a
  `__tablename__`, and never subclass a concrete model to extend it (that is
  joined- or single-table inheritance, both wrong here).
- **No model declares a `relationship()`**, so SQLAlchemy does not sort INSERTs
  by foreign key. When one flush writes a parent and a child, `await
  db.flush()` after adding the parent. A column default such as `uuid.uuid4`
  applies only at flush, so set the id explicitly when a child needs it first.
  Relationships would bring lazy loading, a `MissingGreenlet` trap in async
  code.
- **Models and Pydantic schemas stay separate layers.** Models are rows,
  `app/schemas/` are request and response shapes.

## Accounts

- **There is no shared identity table.** An account is an
  `applicant_profiles` row (a job seeker) or a `company_memberships` row (an
  employer-side user). The row's `id` is the account's `auth.users` id, with no
  default: create the auth user first, then the row. `routers/auth.py`'s signup
  does this and deletes the auth user again if the profile insert fails.
  `company_profiles` is the employer, and `company_id` is a plain foreign key.
  Consequences: an employer user belongs to one company, and one person with
  both roles needs two emails. HireLoop's focus is the job seeker; the company
  side is inherited and lightly used.
- **No table stores a password or hash.** Supabase Auth (GoTrue) owns
  credentials. `auth_users.py` is a one-column stub so SQLAlchemy can resolve
  the foreign key; `alembic/env.py`'s filters keep autogenerate from creating or
  dropping it. Do not add columns to it or query through it.
- **`email` is a copy** of `auth.users.email`. `get_current_account`
  (`app/deps.py`) copies a changed one onto the row on the next request.
  **`contact_email` is the email employers see** on resumes and forms; read it
  through `email_for_employers`, never `email`.
- **Names:** the account tables keep `first_name`, `middle_name`, `last_name`
  and `full_name`. `full_name` is always the parts joined; every writer sets all
  four through `app/services/names.py` (`name_columns`).
- **`avatar_path`** is a path in the private `Avatar` Storage bucket, never a
  URL or bytes (`../../../docs/avatar.md`).
- **`onboarding_completed_at`** is app state, set once when preferences are
  saved. NULL until onboarding completes.
- **`resume_header_extra`** (100 characters) is the resume header's Additional
  line. It never goes to a model: no model path reads the profile.
- **`phone_country`** is the phone's country with its code as forms ask
  it, "Canada (+1)", or the code alone, "+44" (`schemas/profile.calling_code`
  writes it; #352: +1 alone can't tell Canada from the US).
  **`work_location`** is where the student will work from, free text; NULL
  means `location`. Both are for the extension (#305, #286).
- **`updated_at`** is maintained by SQLAlchemy's `onupdate`, which misses edits
  made from psql or a dashboard.

## Enums

- **A native Postgres enum stores the member name, not the value.** For
  `company_size_range` the column holds `ONE_TO_FIFTY` while `== "1_50"` is
  true in Python. Compare against the member (`status ==
  profile_status.active`), never a string literal, and never write raw SQL
  against the value. A new enum keeps name and value identical, or passes
  `values_callable`. Do not add a third convention.
- **`StrEnum` already subclasses `str`.** `class X(str, enum.StrEnum)` raises.
- **Adding or renaming an enum value is a hand-written migration**
  (`ALTER TYPE ... ADD VALUE` does not autogenerate and does not roll back).
  Postgres refuses a query that names a value its enum lacks, so a query must
  not name a value the database may not have yet. Example: ask "did the user
  apply?" as `stage NOT IN dto.BEFORE_APPLIED`, never `IN dto.APPLIED_STAGES`.
- **Prefer a CHECK on text** for a list that may grow (`closed_reason`,
  `custom_section.layout`, preference values): a new value is one migration that
  rolls back.
- **Changing or removing enum values safely is expand, then contract**: add the
  new values; ship code that writes only new values and reads both; move the
  rows in a second migration; ship code without the old values; then rebuild the
  type without them. Never put the move and the drop in one migration. The
  `experience_level` change is the worked example (`student`, `new_grad`,
  `experienced`; `queries/jobs/legacy_levels.py` was the bridge). The Jobs page
  filter offers `new_grad`, and `filter_levels` makes `new_grad` match
  `student` too.

## A new column reaches the database before the model that maps it

`deferred=True` keeps a column out of reads, not writes. An ORM INSERT names
every mapped column, adding an explicit NULL where nothing is set. If the model
is running against a database without the column, every insert fails. So a
migration must be applied before the code that maps its column or table starts.
With Docker Compose the `migrate` service runs `alembic upgrade head` on every
`up`, before the API starts, so an upgrade is safe. When running the API by hand,
run `uv run alembic upgrade head` first (the user runs it, never Claude). A
column whose value the database supplies (`Computed`, `server_default`) is left
out of inserts. A NOT NULL boolean needs a Python-side `default=` as well as a
`server_default`, because a test that builds the object without a session never
sees the server default.

Every new table's migration enables RLS with no policies (deny-all backstop).

## The experience bank (`bank.py`)

Entries, bullets, skills and custom sections. Rationale:
`../../../docs/resume.md`. Rules every write follows are in
`../services/bank.py`, the only writer.

- **`bank_section` has six fixed sections and `custom`.** Skills is its own
  table. A section the user names is a `bank_custom_sections` row (name, layout
  `entries` or `lines` as a CHECK, owner `resume_id`); a custom entry has
  `section = 'custom'` and `custom_section_id`, and only then. One name per
  owner, ignoring case; at most `MAX_CUSTOM_SECTIONS` per owner, checked in
  code. See `../../../docs/custom_sections.md`.
- **`experience_banks` has one row per applicant**, made by the first bank
  change. Its `embedding` is the only user vector the recommender reads, and
  `removed_skills` holds catalog keys of skills the user deleted so a later
  reading or Tailor never adds them back.
- **`year_only`** (`text[]` of `start_month`, `end_month`, `award_date`) marks
  dates given as a year alone, which print as the year. A date an edit changes
  loses its mark unless the edit names `year_only` (`bank.with_years`).
- **Section fields are plain nullable columns on `bank_entries`**, not JSONB.
  `SECTION_FIELDS` in `schemas/bank.py` says which section owns which. The
  lists `coursework` and `tools` are `text[]` defaulting to `'{}'`; empty is
  `[]`, never NULL.
- **`bank_skills.position`** is the user's order, nullable (unordered skills
  list after ordered ones). Only `services/bank.py` writes it.
- **A skill name appears once per owner, ignoring case**
  (`bank_skills_applicant_name_key`, `NULLS NOT DISTINCT`).
- **Bullet positions are 0..n-1 within an entry**, renumbered by the service. No
  unique constraint, so a reorder does not have to dodge its own rows.
- **An entry or skill belongs to at most one upload** (`resume_id`, ADR 0004,
  `../../../docs/bank_by_resume.md`). Uploads never merge. It cascades: deleting
  an upload deletes its rows. NULL means the user made it.
- **A skill can belong to one built resume instead**
  (`bank_skills.built_resume_id`): Tailor's picked skills, shown on that resume
  only. At most one owner (`bank_skills_one_owner_check`). `load_bank` leaves
  them out unless the caller names the resume (`local_to`).
- **`bank_bullet_variants` has two possible owners, at most one set**: a job
  posting (Tailor) or a built resume (a local variant), with a CHECK. Neither
  set means a variant of the bank's own.
- **Any bank write clears the embedding** by marking it stale and notifying the
  bank job (`../services/matching/CLAUDE.md`). A route that writes `bank_*` rows
  itself leaves the recommender on an old vector.

## Built resumes (`built_resume.py`)

Rationale: `../../../docs/resume.md`. What shows: `../services/resume_view.py`.

- **Choice rows hold no text.** `built_resume_entries`, `_bullets` and `_skills`
  say only whether a bank item shows, its position and (entries) the GPA and
  coursework toggles. Words always come from the bank. Never copy bank text onto
  a built resume.
- **No choice row means not on the resume.** Deleting a bank item cascades to
  its choice rows.
- **A base resume has no `job_posting_id`; a tailored one has one**, unique per
  applicant and posting (`built_resumes_applicant_posting_key`).
- **`page_settings` is JSONB**, `{}` at Jake's own page. Read it through
  `built_resumes.page_of`. The schema checks it on the way in.
- **The default resume is two pointers, at most one set**:
  `applicant_profiles.default_resume_id` (an upload) and
  `default_built_resume_id`, each `ON DELETE SET NULL`, with a CHECK. Setting
  one clears the other (`set_default`). Code that reads "the default" checks
  both. The recommender and Scout read neither: they read the bank.
- **A bullet choice may name a variant** (`variant_id`); `ON DELETE SET NULL`
  brings the original back. The table cannot check the variant belongs to the
  bullet; whatever writes `variant_id` must.

## Uploaded and sent resumes

- **`resumes.text_hash`** (sha256 of normalized text) is the duplicate check's
  key, through the partial unique index `resumes_text_hash_key`. Uploads with
  no text (NULL) never clash. Changing the extraction or hash makes stored hashes
  stale (a re-upload then gets through, never the reverse).
- **`resume_readings`** is the reading log, one row per reading of an upload
  (route, reader, why the parser's reading was saved, time, counts, the model
  that replied and its tokens). **It never holds resume text, a name or a
  field's value.** Its text columns hold only the code's own words
  (`ROUTES`, `PARSER_REASONS`) and a model's name. No CHECK on them on purpose:
  the row commits with the upload, so a value the database refused would fail
  the upload. `tests/test_resume_readings.py` lists every column. Written only
  by `services/resume_reading.py`; kept 90 days (`services/retention.py`).
- **`sent_resumes` content never changes after it is written** and its file is
  never overwritten (`../../../docs/sent_resume.md`). Its file is exactly one of
  `storage_path` and `snapshot_id` (`sent_resumes_one_file`). Snapshots are
  gzipped JSON, one per applicant and content, and `snapshot_id` is
  `ON DELETE RESTRICT`. `built_resume_id`, `uploaded_resume_id` and
  `job_posting_id` are `ON DELETE SET NULL`, at most one source set.
  `storage_path` may be shared, so remove a file only when
  `services/sent_resumes.py`'s `file_in_use` says no row needs it.
- **`student_documents`** holds one file per user and kind (only `transcript`).
  The file sits under the user's folder in the `Resume` bucket, so deleting the
  account removes it. `local:` paths serve from `LOCAL_FILES_DIR` for
  development only (`services/local_files.py`).

## Cover letters (`cover_letters.py`)

Rationale: `../../../docs/cover_letters.md`. `source` (`upload`, `own`,
`ollama`, `claude`) and `status` (`ready`, `pending`, `failed`) are CHECKs on
text, so a new value is one migration that rolls back. A model with a column
named `text` must import SQLAlchemy's `text` under another name
(`sql_text`): inside the class body the column shadows the function. Partial
unique indexes carry the rules: one default per applicant, one letter per
Claude request, one upload per `text_hash`. `job_id` is `ON DELETE SET NULL`
(a letter outlives its posting); `claude_request_id` too (a request expires
after a day).

## Jobs

### `job_postings`

One table holds company-posted jobs (`company_id` set) and scraped jobs
(`company_id` NULL). A scraped job's employer is `company_name`, and its
`apply_url` is unique: the key the import upserts on. `source` is NULL for a
job read from a company's own board and names the shared list a job came from
otherwise (`simplify`, `speedyapply`, `coawp`, `careerkernel` or `jobright`, a CHECK; `../scraper/lists.py`). It does
not say company or scraped: that is `company_id IS NULL`.

- **The nullable columns are nullable for scraped rows only.** The CHECKs
  `company_job_complete` and `scraped_job_completed` say what each kind needs.
  Add a column one kind needs to the matching CHECK, not a bare NOT NULL.
- **Anything listing jobs across companies must decide** whether it wants
  `company_id IS NULL`. Company routes filter on `company_id = account.company_id`,
  which a scraped row never matches.
- **Scraped rows enter only through `app/scripts/import_jobs.py`** (and the
  scraper worker's `import_feed`), because that runs the location and role
  resolvers and writes `job_locations` and `job_role_tags`. A row written any
  other way never appears in the location or role filters.
- **`status` defaults to `published`.** `unlisted` is in the enum but unused
  (a job a user adds by link is `added_by_student`; ADR 0008).
- **`closed_reason`** is text with a CHECK (`gone_from_board`, `board_gone`,
  `filtered_out`, `replaced`, `unknown`, `link_gone`, `closed_by_admin`), written by the import, the
  scraper's closures, the lists (`../scraper/lists.py`) and the snapshot seed
  (`../scraper/snapshot.py`). A reason added to the CHECK joins the import's
  `CLOSED_REASONS` too. `closed_by_admin` (`../services/close_jobs.py`) is the one
  reason no import undoes; `link_gone` (`../scraper/gone_links.py`) yields to a
  board read, never to a public list.
- **`company_domain`** is the employer's own registered domain, for its logo.
  The CHECK allows only a bare lower-case host name, since it goes into an image
  URL. Never a careers subdomain or a hiring system's host.
- **`embedding`** is `vector(768)` and **`fts`** a generated `tsvector` (title
  weighted A, description D) with a GIN index; `Computed` keeps it out of every
  write. **`keywords`** (JSONB, at most 20) and **`keywords_hash`** cache Tailor's
  keyword extraction; a different hash means stale (`services/keywords.py` is the
  only reader and writer). All are `deferred`. What writes the embedding is
  `../services/matching/CLAUDE.md`.
- **A trigram GIN index on `company_name`** serves `ILIKE` and fuzzy search; a
  query under 3 characters scans anyway.
- **`posted_at`** is when the job board says the job went up; `created_at` is
  when the row was stored. A board list that gives no date gets the one the
  posting's page states (`scraper/descriptions.py`), and an import never
  clears a stored one. The Jobs page's two-week window reads `posted_at`,
  or `created_at` for a job the board gives no date (`in_window()` in
  `../queries/jobs/filters.py`).
- **`first_listed_at`** and **`relisted_at`** are set together, only for a job
  put up again (#327): its date moved over 7 days within one source, or
  Jobright lists a copy over 7 days newer. NULL means one known date. The
  first never moves. The import writes them; only the job's own page reads
  them.

### Locations (`locations.py`, `job_locations`)

- **`countries.code`** is ISO 3166-1 alpha-2 and **`states.code`** ISO 3166-2
  (`US-CA`): the code is the key, so a filter is `job_locations.state =
  'US-CA'` with no join. The foreign keys are for integrity (Postgres rejects
  `'NY'`). Filter with the country too, so the `(country, state)` index leads.
- **Each place a job is offered is one `job_locations` row.** `country` is NOT
  NULL with its own FK (a composite FK is skipped when a column is NULL);
  `state` is nullable; the composite FK `(state, country)` rejects a mismatch;
  `UNIQUE NULLS NOT DISTINCT (job_id, country, state)` (Postgres 15+, so test on
  15 or later); CASCADE from the job.
- **Display uses `location_label`, else `location_raw`**, never these rows. The
  codes are for filtering and lose the city.
- **Remote is `work_style`, not a location.** Never add a "REMOTE" code. A
  remote-anywhere job has no `job_locations` rows and the location filter keeps
  it under every place (`unplaced_remote` in `queries/jobs/filters.py`).
- **`ZZ` is a catch-all for places outside the seed** (country `ZZ`, state
  `ZZ-ZZ`), ISO's user-assigned code. The resolver should still return nothing
  on a miss rather than fall back to it.
- **The seed is the US only**: US plus `ZZ`, with the US states, DC and outlying
  areas as `US-*` states. A posting elsewhere stores `ZZ`. To add a country,
  write a new seed migration (never edit an applied one). Seed rules: freeze
  rows inline (never read pycountry at upgrade time), top-level subdivisions
  only, English names with no commas, nothing that is already a country. The
  company job form's `COUNTRIES` list in the frontend mirrors this table by hand.
- **The resolver** (`../services/location_resolver.py`) is pure: free text to
  places, built from the `countries` and `states` tables plus
  `data/places.tsv` (a GeoNames gazetteer, CC BY 4.0, whose attribution line
  must stay; build it with `scripts/build_geonames.py`, never by hand; the same
  script builds `data/us_city_points.tsv`, where `near_city.py` finds each US
  town). **Add a
  failing string to `tests/test_location_resolver.py` before changing a rule**:
  the rules interact. Unresolved postings are stored anyway with no rows, and
  `location_raw` keeps the text for a later re-resolve. A
  segment naming the USA reads no city abroad (but one of a million people or
  more, beside another US city, is a list of offices), and a US state after a
  town known only abroad takes it in, under a million people ("London, New
  York" stays two places); without this "Liverpool, New York, USA" matched a
  UK filter (#334). Known accepted misses:
  `Santa Cruz`, lone `LA`, `Birmingham`.

### Job roles (`job_roles.py`)

The short list of roles the Jobs page filters by, and the roles each job is
tagged with. Design: `../../../docs/search.md`.

- **`job_roles` is keyed by `slug`**, which never changes once shipped (it is
  copied into every tag, preference and alias). A rename changes `name`.
- **Only migrations change the list**, each a frozen copy of its rows. Never
  import a Python constant into a migration. The frontend reads the list from the
  API.
- **`job_role_tags` is many-to-many**: no `role_slug` column on `job_postings`.
  Deleting a job drops its tags (CASCADE); deleting a role is refused while a
  job has it (RESTRICT), so a role's removal migration deletes its tags first.
- **Adding a role is a seed migration plus its aliases** in
  `../services/role_resolver.py`, which raises on an alias for a slug the
  database lacks, so the import fails loudly if the migration is not applied.
- **Resolver rules** (`../services/role_resolver.py`): add a case to
  `tests/test_role_resolver.py` before changing an alias. `WORD_FORMS` holds a
  person's forms, never a process. An `OUTRIGHT` role's aliases name the job,
  not only its field. One phrase, one owner. Precision over recall: a title that
  names no role gets no tag. Search reads the title as well as the tag.

### Saved preferences (`preferences.py`)

- **`applicant_preferences`**, one row per applicant, text with CHECKs (not
  enums) that mirror the values `routers/jobs.py` accepts. A new filter value
  changes both.
- **Roles are `applicant_job_roles` rows** (FK to `job_roles`, RESTRICT); a role
  the user typed is text in `custom_roles` (at most 5, 2 to 60 characters).
  Places are `applicant_locations` rows built like `job_locations`;
  `Place.from_code` turns a filter code into one for the Jobs page and the
  preferences route alike.
- **`hidden_job_sites` is what the user turned off**, never what is on
  (`../../../docs/search.md`, Job Site). It names job sources. No CHECK on its
  values: a new source must not need a migration; the API's `JobSourceKey`
  refuses others.
- **Date Posted is never saved**: a fixed "past 24 hours" would empty the feed
  within days.
- **Saving preferences finishes onboarding** (`PUT .../preferences` sets
  `onboarding_completed_at` once, in the same transaction).

## Applications

### `job_applications`

One row per (applicant, job), primary key `(applicant_id, job_id)`, CASCADE from
both sides. A join table, never an array on `job_postings`. Design:
`../../../docs/email_tracker.md` and ADR 0008.

- **`stage` is the status** (`dto.application_stage`: `saved`, `in_progress`,
  `queued`, `needs_you`, `skipped`, `applied`, `interviewing`, `offer`,
  `rejected`). `saved` is a bookmark, not an application: nothing queues it
  by itself. `in_progress` (migration `c8e4a7d2f915`) is a form the applicant
  started in the extension and has not submitted: before applied, on the
  Tracker like saved, in `BEFORE_APPLIED` and off the Jobs page. The stage
  menu never sets it (422), and an Applied or Auto Apply press moves it on.
- **Interviewing, offer and rejected count as applied.** Ask "did the user
  apply?" through `dto.BEFORE_APPLIED` (see Enums), never `stage == applied`.
- **`applied_at` is NULL until the user applies**, and the
  `job_applications_applied_dated` CHECK keeps an applied row dated. It is the
  submit's time, never the queue's. The column defaults (`applied`, `now()`)
  are for applied inserts; a queued insert must name `stage` and `applied_at`
  NULL (`auto_apply/queries.py`). Every write to an applied-or-later stage dates
  the row with `coalesce(applied_at, now())`.
- **The Applied button upserts**: a saved, queued, skipped or needs_you row
  becomes applied; an applied row keeps its first `applied_at`.
- **`company_name` and `title`** hold the text the user typed for a job they
  added by link; the tracker shows them only while the job is an added one
  (`postings.typed_text`). Two students who add the same link share one
  posting, whose own `company_name` and `title` are the first student's
  typing, so every reader of a job a student may have added (one reached
  through `OPEN`, `tracked_by` or `postings.reachable`) shows and prompts with
  `typed_text` in SQL, or `postings.seen_text` for a loaded `Job_Post`: the
  Written Answers page, saved answers, AI drafts, Gmail notices, cover letters,
  connections and company briefs. Reading `Job_Post.company_name` there put one
  student's typing into another's emails and AI prompts (2026-12-16 audit).
  The logo follows the same rule: `postings.typed_logo` in SQL and
  `postings.seen_logo` for a loaded posting drop the first add's logo and
  domain when this student typed another company, so the job link's own site
  is shown instead.
- **`description`** is the text the user sent with a job they added. Read it
  with `postings.SEEN_DESCRIPTION` in SQL or `postings.seen_description` for a
  loaded `Job_Post`, never write it to the shared posting, and never pass it
  to a company brief, which other users read (ADR 0008).
- **`keywords` and `keywords_hash`** are Tailor's keywords for a job the user
  added, read from their own title and description. Tailor, the keyword match,
  Fit to One Page and the ATS score load their job with `postings.for_resume`,
  never `session.get(Job_Post, ...)`, which would read the first adder's title
  and share one user's keywords with others.
- **`sent_resume_id` names the resume it went out with.** Its foreign key is
  composite `(sent_resume_id, applicant_id)` so another user's sent resume is
  refused; deleting the sent resume clears the link alone (`ON DELETE SET NULL
  (sent_resume_id)`, Postgres 15). That it was sent to this posting is checked in
  Python.
- **`answer_review`** (JSONB) is the pre-submit review's one verdict per
  application, written only by `app/auto_apply/review.py`. A snapshot: a flag
  counts only while its answer equals the one read.

### `application_events`

Dated things on an application (interview, due date, offer, rejection,
follow-up). When it happens is exactly one of `at` (an instant) and `on_day` (a
date): never store a date as midnight UTC. The composite FK `(applicant_id,
job_id)` cascades. An event moves its application forward, never back
(`queries/tracker.py` `advance`); only the stage menu moves it backward. `status`
and `source` exist for the Gmail reader; one typed by hand is `accepted` and
`manual`. Its three enums keep names equal to values.

### `notifications`

One row per digest, followed company's news or job Auto Apply couldn't finish (the
bell's entry), written by `../services/job_alerts.py`,
`../services/company_follows.py` and `../auto_apply/notices.py` (`auto_apply`, at
most one unread for each job).
`type` is a plain string (no enum), and `data` holds the digest's jobs as a JSON
array, so the bell renders without a second query. `job_id` inside `data` is not
a foreign key: a notification is a historical record. `read_at` is NULL until
the user opens it or marks all read. `applicant_profiles.job_alerts_enabled`
gates alerts.

### `company_follows`

One row per applicant and directory key (`queries/companies.py`). `created_at`
is the Follow press: a second press never moves it. `told_job_ids` holds only
the jobs the user was told about; the row is locked while it is read and
written, and committed before any email.

### `hidden_companies`

One row per applicant and directory key (#364). `name` lets Settings list a
company with no open job left. `queries/companies.py` `fetch_hidden_companies`
turns the keys into the spellings `JobFilters.hidden_companies` leaves out:
every job list and every match, never one company's own page (`?company=`), and
never an application the user already has.

## Application answers (`autofill_answers.py`)

A user's answers to the questions hiring systems repeat: work authorization,
sponsorship, visa, clearance and the voluntary self-identification questions.

- **One JSONB bank per applicant** (`answers`, key to answer), `NOT NULL DEFAULT
  '{}'` with a CHECK that it is an object. A new question joins with no
  migration.
- **The answer is an option key, never a label.** Keys and options are Literals
  in `schemas/autofill_answers.py`; labels are the frontend's
  (`frontend/src/lib/autofill-answers.ts`). No question text is stored.
- **Written per key, never replaced whole**: `PATCH` merges in the database, so
  a stale tab cannot erase an answer it never loaded. A key or option the code
  no longer knows reads as unanswered.
- **The resume header reads one answer**: `work_authorization_status =
  us_citizen` prints "U.S. Citizen". Read citizenship from the bank, never a
  copy.
- **Self-identification answers are sensitive.** Only their owner reads them
  (`owned_applicant`) and they never go to a model. Hispanic or Latino and race
  are two keys.
- **`how_heard` is free text** (the user's own "LinkedIn"), like `address_line1`.
  It answers "How did you hear about us?": the extension fills it.
- **Contact details stay on `applicant_profiles`**, never in the bank. A fact
  lives in one place.
- The Answer bank (`answer_banks.py`) and the extension's `fill_*` profile
  columns hold the same kind of data for the extension's fills; `version` goes
  up on every write, in the same statement. Only the owner reads them.

## Imported connections (`linkedin_connections.py`)

`linkedin_connections` holds other people's details from the applicant's own
LinkedIn export. No email column, ever. Every query filters on the applicant;
an upload replaces the whole import. Rules: `../../../docs/connections.md`,
"People you know".

## Extension and connector tables

- **`written_answers`** is a row per question, keyed by the application
  (CASCADE). It is the work queue between the extension's batch tab and the
  user's Claude (the tab writes questions, the connector saves answers, the tab
  reads them back) and the record of what that application was sent. `own` marks
  the user's own words, which a later Claude save never overwrites. `review`
  (JSONB) holds the answer's Essay plan or the fact Claude asks the user for.
  Later forms never read this table; they read the Answer bank.
- **`connector_clients`, `connector_requests` and `connector_tokens`** belong to
  `app/connector/oauth.py`, the only writer. Tokens and codes are stored as
  sha256 only; a `grant_id` ties an access token to its refresh token so revoking
  one revokes both. Deleted with the account. Personal tokens
  (`connector/personal.py`) are rows here too, under one fixed client.
- **`claude_requests`** is the hand-over for the extension's Claude path (a
  fill, or a press of **Autofill with HireLoop AI**, with Claude as the
  writer): one row per fill or press, holding the job, the page text and the written questions;
  Claude's saved answers and cover letter land on the same row for the panel
  to read back (`routers/claude_requests.py`, `../../../docs/claude-mcp.md`).
- **`calendar_connections`** is one row per applicant for Google Calendar
  (`../../../docs/google-calendar.md`): the token as a Fernet token, HireLoop's
  own calendar's id, and `synced`, the fingerprint of each event last sent.
- **`gmail_connections`** is one row per applicant for Gmail notifications
  (`../../../docs/gmail-notifications.md`). The app password or OAuth token is
  stored only as a Fernet token under `GMAIL_ENCRYPTION_KEY`; no schema
  returns it. `last_error` records a failed send instead of raising.
  `read_codes` (verification codes) and `read_replies` (suggested updates) are
  separate switches: neither turns the other on or off. `can_read` is what
  Google allowed, never a switch: never infer it from a switch, or turning one
  off sends the person back to Google (2026-12-31). No code, subject or
  body read for a code is stored or logged.
- **`writing_samples` and `style_cards`** are a user's own writing: up to three
  samples (checked in code) and at most one card. **Any change to the samples
  deletes the card in the same transaction**, so a card always describes the
  current samples. `imported` marks a sample an import brought.
- **`company_briefs`** has one row per company, shared by every user (key: the
  company name folded, `team` '' for the company or the team's folded name).
  `facts` is written only by `app/auto_apply/briefs.py` after each fact's quote
  was found on its page. `posting_teams` stores the team a posting names.
- **Inherited and inert**: the tables for the old desktop app and fix reports
  (`model_usage`, `app_sign_in`, `apply_reports`, `fill_reports`, `fill_events`,
  `disabled_job_systems`, `job_system_requests`, `uninstall_answers`,
  `rules_*`, `daily_counts`) are still in the schema. Leave them alone unless
  you are removing a feature end to end. `model_usage`, `apply_reports` and
  `rules_*` lost their code on 2026-12-27: nothing writes them, and retention
  still purges `model_usage` and `rules_*`.

## Scraper tables (`scraper.py`)

`Scraper_Schedule`, `Scraper_Task` and `Job_Source` belong to the scraper worker
(`../../../scraper/CLAUDE.md`). For `Job_Source`:

- **One row per (schedule, `apply_url`).** `external_id` is the posting's id on
  its hiring system, written by `update_sources`.
- **`description_version`** is the `PAGE_VERSION` at the last successful
  description fetch. NULL means "needs fetch"; only a success stamps it, also
  when the page has no description, so that page is not read again. Migration
  `b6e1f0a39c52` reset it once for wiped postings inside the two-week window.
- **`description_attempts`** counts failed fetches (NOT NULL, default 0); the
  worker stops at `MAX_DESCRIPTION_ATTEMPTS`. A success resets it.
- **`description_fetched_at`** is when the description was last fetched.
- Inline providers (Lever, Ashby, Recruitee) stamp the version during phase 1.

## Job-site sign-ins — `site_accounts.py`

The accounts the extension makes on a hiring system's own site (a Workday
tenant, an iCIMS or Taleo career site) when it asks for one before the
application. Routes: `routers/site_accounts.py`; sealing:
`services/site_secrets.py`.

- **The password is never stored in the clear.** `password_sealed` is
  AES-256-GCM under `SITE_ACCOUNTS_KEY`: a 12-byte nonce, then ciphertext
  and tag. The associated data is the row's id and its owner, so a sealed
  value copied to another row or student fails to open. The model sets
  `id` in Python (`uuid.uuid4`) because sealing needs it before the insert.
- **The key is never rotated.** A new key opens none of the old rows, so
  `generate-keys.sh` writes it once and keeps it, and the self-hosting
  README's Backups says to keep it with the database. `key_version` is 1
  and exists for a rotation tool that is not built (decrypt with the old
  key, seal with the new, bump the version).
- **One account per site, reused, never replaced.** `site` is the page's
  host, lower case (Workday accounts are per tenant host). A Create Account
  form on a site that already has a row gets that row's password back, so
  a form shown twice can't overwrite a password that may already be in use.
  The student deletes the row in Application Info to get a new one.
- **The server makes the password** (`new_password`: 20 characters, or the
  password box's maxlength down to 12, with upper, lower, digit and one of
  `!@#$%*-_+=?`, never a symbol first or last) and saves it before the
  extension types it, so a filled password is never lost.
- **Never log or echo a password.** Errors name the row id only; every
  answer that holds one is sent `Cache-Control: no-store`.
- **`sign_in_url` is stored unsealed, so it keeps only
  `scheme://host[:port]/path`** (`clean_sign_in_url`): a query string,
  fragment or `user:pass@` can carry a token.
- **A weak key is refused like a missing one**: `load_key` wants 32 bytes
  with at least 8 distinct values, so a hand-typed all-zeros key gives 503.
  Generated keys always pass.
- **A duplicate insert race answers, never 500s**: `for-page` returns the
  row that won, add-by-hand returns 409. On Sign In, a row that won't open
  is skipped so one bad row can't block the site's other accounts.

## Known gaps

Real, not forgotten.

- No index on `company_memberships.company_id`, the column every authorization
  check filters on.
- Only `company_profiles.id` has a UUID default. The account tables must keep
  having none: their id is the `auth.users` id.
- `company_profiles.contact_email` is unique, which forbids two companies
  sharing an inbox. Probably wrong; confirm before relying on it.
- Deleting a company deletes its HR users' accounts (their membership is the
  account). Confirm that is wanted before writing a company-delete path.

## Pointers

- Auth, and why not PostgREST: `../../CLAUDE.md`.
- Migration rules, schema filters, what autogenerate does not emit:
  `../../alembic/CLAUDE.md`.
