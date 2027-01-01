# Resumes: schema design

The tables behind resumes, and why they are shaped this way. Alembic is the
source of truth for what the schema is. The models are in
`backend/app/models/bank.py`, `resume.py`, `built_resume.py` and
`sent_resume.py`. Related docs: `bank_by_resume.md`, `sent_resume.md`,
`tailor_resume.md`, `custom_sections.md`.

## Three kinds of resume

| Kind | Table | What it is |
|---|---|---|
| Uploaded | `resumes` | A file the user uploaded, plus its extracted text. Its reading fills the bank. |
| Built | `built_resumes` | A choice over the bank, rendered to a PDF. Base, or tailored for one job posting. |
| Sent | `sent_resumes` | A frozen record of what an employer received. |

Resume facts are stored once, in the **experience bank**, per user and not per
resume (ADR 0001). The old `resume_education`, `resume_experience` and similar
tables were never built.

## The experience bank

```
applicant_profiles
  ├── experience_banks   one row per user: the bank embedding, and the skills the user removed
  ├── bank_entries       one per job, degree, project, club role, award or certification
  │     └── bank_bullets the entry's lines, in order, in their original wording
  └── bank_skills        a plain list, each with an optional group, in the user's order
```

- **Six entry sections.** Skills is the seventh section, but a skill is its own
  row, so the `bank_section` enum has six values plus `custom` for a section the
  user named (`custom_sections.md`).
- **One entry shape for every section.** Title (required), organization,
  location, start month, and an end that is a month, Present or expected. The few
  fields one section needs are columns on the same row and stay null elsewhere:
  Education's degree, field of study, GPA and scale, coursework and honors;
  Projects' link and tools; Certifications' issuer; Awards' one date.
  `backend/app/schemas/bank.py` decides which section owns which field.
- **Months are dates on the first of the month**, sent as `YYYY-MM`. A resume
  shows a month, never a day.
- **The embedding lives on the bank row.** A null embedding means "make it again
  on the next recommendations request", so every change to an entry, bullet or
  skill sets it back to null. The recommender and Scout read the bank.
- **The duplicate check** matches section, title and organization, ignoring
  case. It warns and never blocks, since two real roles may share a title. It
  checks only the same owner's entries (`bank_by_resume.md`).
- **A skill is one list per user, never tied to an entry.** Links from skills to
  the entries that showed them were removed: nothing used them. The one
  exception is a skill Tailor adds, which belongs to that tailored resume only
  (`bank_skills.built_resume_id`, `tailor_resume.md`).
- **A bullet variant is another wording kept beside the original**
  (`bank_bullet_variants`), never in its place. It belongs to a job posting (made
  by Tailor) or to one built resume (typed in the editor), never both. The same
  wording for the same bullet is stored once. Variants never reach the
  embedding. Rules: `services/bank.py`, `services/tailor.py`.
- **Typing on a bullet in the editor makes a local variant**: at most one per
  bullet and built resume, updated as the user types, and deleted when they type
  the original back. The bank's bullet never changes there. An entry's title,
  organization, location, GPA, coursework, honors and a project's tools typed in
  the editor do change the bank, so those facts match on every resume. The
  header's name, phone and links change the profile. Rules:
  `services/built_resumes.py`, `update_choices`.
- **The bank page shows the original wording only.** A resume's wording is a
  choice of that resume.

## An upload fills the bank

Every upload is **imported** at once (`adr/0003`). The API extracts the text,
reads it, and writes the entries and skills into the bank in the same
transaction as the `resumes` row. Nothing waits for review: the user fixes an
entry in the bank. All seven sections are read, Leadership & Activities and
Awards included.

- **Each upload owns what it imported** (`bank_entries.resume_id`,
  `bank_skills.resume_id`; `adr/0004`, `bank_by_resume.md`). An import never
  looks at another resume's entries.
- **Import Again** reads a stored upload again and **replaces** what it owns, so
  a parser fix reaches old uploads. **Import Updated Resume** (`PUT`, used when
  the resume picker replaces an upload at the limit) takes a newer file for the
  same row and replaces the file and its entries. Deleting an upload deletes its
  entries and skills.
- **Reading by model first** (`adr/0006`): every reading asks the model, and the
  heuristic parser is the fallback and fills what the model left out. It costs
  one AI reading per upload, up to `AI_PARSING_CAP` a day per user (25 by
  default), counted only when the model's reading is saved. Which local model
  reads is Settings > AI Models, "Resume Reading" (`ai-models.md`), and every
  upload note says whether AI or the rules read it, and why. Onboarding shows a preview first and saves what the
  user confirmed (`adr/0005`).
- **The parser's own output is not stored.** `resumes.parsed_json` was dropped,
  because two stores of the same facts drift apart.

## Uploaded resumes: `resumes`

| Column | Notes |
|---|---|
| `id`, `applicant_id` | `applicant_id` is a foreign key to `applicant_profiles`, `ON DELETE CASCADE`. Only applicants can own resumes. |
| `original_filename`, `storage_path` | The file lives in the private `Resume` Storage bucket. |
| `status` | `uploaded`, `parsed` or `parse_failed`. |
| `raw_text` | The extracted text. |
| `text_hash` | sha256 of the normalized text. A partial unique index on `(applicant_id, text_hash)` stops duplicates (`sent_resume.md`). |

- **The limit is 5 uploaded resumes.** Built and sent resumes do not count. The
  API checks before writing.
- **Each upload creates a new row.** The default resume is a pointer on
  `applicant_profiles`, not a flag on `resumes`.

## Document names

A new document never takes a name another document of the same user has:
`Resume.pdf`, then `Resume_2.pdf`, `Resume_3.pdf`. One rule
(`backend/app/services/document_names.py`, `free_name`) covers uploaded,
generated, tailored and copied resumes, cover letters and the transcript, and
compares names across all of them, ignoring case. It takes the applicant's lock
before it reads the names, so uploads sent at once never share one: call it
last, after a model call. Only one or two digits count as a number, so
`Resume_2026` becomes `Resume_2026_2`. Rename takes the name as typed.

## Built resumes

A built resume is a choice over the bank, never a copy of it (ADR 0001):

```
applicant_profiles
  └── built_resumes            name, template id, page settings, optional job posting
        ├── built_resume_entries   entry: shown, position in its section, GPA and coursework toggles
        ├── built_resume_bullets   bullet: shown, position in its entry, variant (null: the original)
        └── built_resume_skills    skill: shown, position, its group on this resume (null: the bank's)
```

- **No text on a built resume.** The view (`services/resume_view.py`) joins the
  choices to the bank's current text, so a fix in the bank shows everywhere. A
  bullet choice may name a variant. Deleting the variant brings the original
  back (`ON DELETE SET NULL`).
- **No choice row, not on the resume.** Generate writes a row for everything in
  the bank at that moment. What is added later stays off until the user picks it
  in the editor's Experiences picker. Bullets and skills follow the same rule. A
  copy of an entry (same section, title, organization and months) gets a row
  with `shown` false.
- **Base or tailored by `job_posting_id`.** Null is a base resume. A posting has
  at most one tailored resume per user. Deleting the posting deletes its
  tailored resume. Sent resumes keep their own record.
- **A name and a last-edited time.** An unnamed resume is "Resume #N", one past
  the highest number the user's resumes carry. A name in use gets a number
  ("Document names" above). `updated_at` is the resume's last
  edit (its choices or name). A write to a choice row does not touch the
  resume's own row, so the service marks it (`touch`). A fix in the bank does not
  count as an edit to one resume.
- **The default resume is one of two pointers**:
  `applicant_profiles.default_resume_id` (an upload) and
  `default_built_resume_id` (a built resume), both `ON DELETE SET NULL`, with a
  check that at most one is set. A single id column cannot hold a foreign key to
  two tables. Setting one clears the other.
- **Page settings are stored, not a template copy.**
  `built_resumes.page_settings` holds type, spacing, margins, the section order,
  hidden header fields and the style (`resume_render.PageSettings`), each from a
  fixed list. `{}` is Jake's own
  page. A tailored resume takes its source's. The Word file ignores them.
- **The template id is stored, not the template.** `jakes` is the only template;
  the builder's Template picker sets `page_settings.style` (`jakes`, `modern`,
  `classic`, `compact`, all over Jake's template). The Word file is one plain
  layout with no id.

## Sent resumes

A sent resume is what a user applied with, kept as it was. See `sent_resume.md`.

## Authorization

SQLAlchemy connects as a privileged role, so Postgres RLS does not fire.
Authorization lives in FastAPI: each endpoint checks that the authenticated user
owns the `applicant_profiles` row. These tables have RLS on with no policies.
