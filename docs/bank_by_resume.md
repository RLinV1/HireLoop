# The experience bank by resume

Design of how the experience bank relates to uploaded and built resumes. It is
the result of `adr/0004-each-upload-owns-its-entries.md`, as amended by ADR
0005 and 0006. Code: `backend/app/services/bank.py`,
`backend/app/schemas/bank.py`, `frontend/src/app/(seeker)/experiences/`.

## The rule

- **An upload owns what its reading found.** Every entry and skill an import
  writes carries the upload's id (`resume_id`). An import never looks for the
  same entry under another resume and never merges. One exception: an upload
  that confirms onboarding's parse preview (`?replace=matching`) replaces the
  matching entries and skills of the other uploads (ADR 0005).
- **Two uploads that list the same job hold two entries.** Each is edited on
  its own.
- **An entry or skill with `resume_id` null** was made by intake or by Add under a built resume. Nobody owns it. A skill
  Tailor adds is owned by the tailored resume instead (`bank_skills.built_resume_id`)
  and never shows in the bank. The
  Experiences view shows it under All Experiences and under any built resume
  that shows it.
- **A custom section is owned as an entry is** (`custom_sections.md`). Its
  entries carry their own owner, which may differ from the section's.
- **A built resume owns nothing and copies nothing.** Its choice rows
  (`built_resume_entries`, `built_resume_skills`) point at entries (ADR 0001).
- **A sent resume is not listed.** It is a frozen record (`sent_resume.md`).

| Kind | Holds an entry or skill when | Stored in |
|---|---|---|
| Uploaded resume | the item carries its id | `bank_entries.resume_id`, `bank_skills.resume_id` |
| Built resume (base or tailored) | a choice row shows it | `built_resume_entries`, `built_resume_skills` |

Scope: only import, the bank's API and the Experiences view know about
owners. Generate, Tailor's ranking, the recommender, Scout, intake and the
extension read every entry in the bank, so they see a job once per upload.
That is accepted.

## Schema

- `bank_entries.resume_id` and `bank_skills.resume_id`: nullable foreign keys
  to `resumes.id`, `ON DELETE CASCADE`, indexed with `applicant_id`.
- The skill uniqueness key is `(applicant_id, resume_id, built_resume_id,
  lower(name))` `NULLS NOT DISTINCT`: one "Python" per upload, one per tailored
  resume, and one among the unowned skills.
- One column, not a link table. With no merge, an entry has at most one
  upload.
- Deleting an upload deletes its entries, bullets and skills, which drops them
  from every built resume that showed them.
- Both tables have RLS on with no policies.

## Writes

| Action | Route | Effect on the bank |
|---|---|---|
| Upload | `POST /applicants/{id}/resumes` | Inserts every entry and skill found, owned by the new row. The `Resume` row is flushed first. |
| Import Updated Resume | `PUT /applicants/{id}/resumes/{resume_id}` | Replaces the upload's file and its entries and skills. Used when the resume picker replaces an upload at the limit. |
| Import Again | `POST /applicants/{id}/bank/import` | Reads the stored file again and replaces what the upload owns. |
| Delete an upload | `DELETE /applicants/{id}/resumes/{resume_id}` | Deletes its entries and skills. |
| Add an entry or skill | the bank's create routes | Under an upload pick: owned by that upload. Under a built resume pick: unowned, with a shown choice row at the end of its section so it stays in view. |
| Intake | its own route | Unowned. |
| Tailor's picked skill | `POST .../tailor` | Owned by the tailored resume (`built_resume_id`), not the bank. |

- A replace deletes the user's edits to that upload's entries and drops them
  from built resumes. This is accepted: the user asked for a new reading.
- Add's duplicate warning (`DuplicateEntryError`, "Save as new") checks only
  the same owner's entries.
- Every write goes through `services/bank.py` and clears the bank embedding.
- Tailor's upload source reads the entries the upload owns. It must never
  re-import on each run, or a replace would delete the tailored resume's
  choice rows.
- Every reading of an upload asks the model first, with the parser behind it
  (ADR 0006).

### What an upload says it changed

`import_upload` reads the bank before and after its writes and answers
`changes` (`backend/app/services/experience_changes.py`), so every path in the
table says it the same way.

- When the upload held entries or skills before, they are the old side.
  Otherwise the old side is all the student's entries, the primary resume's
  first and then the newest, because the student sees copies as one row.
- `removed` means the row left the bank. A plain upload removes nothing.
- `kept` on an updated entry means its earlier version is still in the bank,
  under the resume it came from.
- Entries pair by section, title and organization, then by section,
  organization and start month, so a new job title is an update.

## The API

`GET /applicants/{id}/bank` returns `resume_ids` on each entry and skill, and
`resumes` for the resume filter (kind, name, posting, primary, created date and
`edited_at`).

- `resume_ids` is the owning upload (at most one), then the built resumes that
  show the item.
- Each entry gets a `copy_group` from `copy_key`, so the rule stays in the API
  and the browser only groups by it (`holdings.ts`, `rowsOf`). Skills group by
  name in the browser.
- Filtering stays in the browser: an upload pick shows what it owns, a built
  pick shows what it shows.

## The Experiences view

- **The resume filter** is a dropdown in the toolbar: All Experiences, then
  the uploaded, generated and tailored resumes, each with its kind or posting
  and a Primary badge, with a search. A pick applies at once, and Clear goes
  back to All Experiences.
- **All Experiences is the opening view when nothing is picked.** It shows
  everything, with copies shown once. The shown row is the primary resume's
  copy, else the first. A copy with a month missing is a separate row. A copy
  that no resume holds, with bullets the row does not show, stays a row of
  its own. Bullets compare in any order. An edit changes the one copy, and
  Clear All is off here, since a row stands for copies on several resumes.
- **The page opens on the primary resume**, else the newest. A `?resume=` that
  names no listed resume opens on All Experiences. With no resume, there is
  no filter and the page shows the whole bank.
- **Every section shows under every pick, empty ones too**, in one order:
  Education, Work Experience, Projects, Leadership & Activities, Awards,
  Certifications, Skills, then the user's own sections. An empty section is a
  short card with a one-line hint, so a user can tell the section exists. The
  section is "Work Experience" on every screen. A printed resume keeps the
  heading "Experience".
- **A side menu** lists the sections with their counts under the pick. Where
  the page is too narrow, a sticky row of the same links replaces it.
- **Add** (each card's +) saves into the picked resume, or into no upload under
  All Experiences.
- **Open Resume** opens the picked resume: a built resume in the editor, an
  upload on its own page. Other row actions stay on the Resumes page.
- **The entry editor** names the other built resumes a save changes ("Saving
  also changes this entry on ..."), at most two names and then "and N more".
  Each name links to that resume's view.
- **Delete** removes the one row, from the foot of the entry's form. It counts
  the built resumes that show it. **Clear All** (in a section's list menu)
  deletes every row the section shows under the pick.
- **The old-upload prompt** ("This resume has no entries in your bank yet",
  with Import Again) shows for an upload that owns nothing.
- **Scout's walk** (intake marking an entry) switches to a resume that holds
  the entry when the pick hides it, else to All Experiences.

## Why not the alternatives

- **Keep the merge.** One entry shared by several uploads made each upload's
  view hard to reason about, and an edit on one view changed the others.
- **Give every reader one source** so copies do not count twice. Out of scope:
  copies are accepted in every reader.
- **Warn before a replace.** The user clicked to have the file read again.
