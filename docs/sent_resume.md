# Sent resumes

How HireLoop records which resume went out with each application. Code:
`backend/app/services/sent_resumes.py`, `backend/app/routers/sent_resumes.py`,
`backend/app/routers/resumes.py`, `backend/app/routers/built_resumes.py`.

## Goal

For every application, the user can see which resume they sent and open it as
a PDF for as long as the application exists, while storage stays small.

A built resume is a live view of the bank (ADR 0001), so without a record
there would be no proof of what an employer received. A sent resume is that
record: **what an employer got**. It is written by Apply Now, "Did You
Apply?" and auto apply. A plain download from the resume editor is not a send
and keeps nothing.

| Kind | What is kept | Why |
|---|---|---|
| Uploaded resume (at most 5) | While the upload exists: a pointer to its file (`storage_path`). After the user replaces or deletes the upload: a parsed copy, gzipped JSON in Postgres, and the file goes | The file must stay anyway while the upload exists, so a pointer costs nothing and is exact |
| Built resume (generated or tailored) | A frozen snapshot: gzipped JSON in Postgres, rendered to a PDF again when opened | It is about 2 KB, where a PDF is about 33 KB |

A built resume's snapshot is exact. An upload's parsed copy is not: it keeps
most words but loses the layout and any section the parser does not read
(summary, publications, languages), and it prints in Jake's template. The page
says "Rebuilt from your uploaded file", with a link that shows the original
text. A scan with no text reads as nothing, so the file is kept instead.

## Data model

```
applicant_profiles
  ├── resumes            text_hash: sha256 of the normalized text
  ├── resume_snapshots   one per distinct content: content_hash, source, data (gzipped JSON)
  │                      UNIQUE (applicant_id, content_hash)
  ├── sent_resumes       one row per send: name then, time, job posting
  │     storage_path  -> an uploaded file    } exactly one (CHECK sent_resumes_one_file)
  │     snapshot_id   -> resume_snapshots    }
  │     built_resume_id / uploaded_resume_id: the source, a record only
  └── job_applications   sent_resume_id -> sent_resumes (ON DELETE SET NULL)
```

- **The sources are a record, not an owner.** Deleting the built or uploaded
  resume nulls the link and keeps the sent resume, with the name it had.
- **`resume_snapshots.source`** is `built` (exact) or `upload` (parsed). It is
  a column so a list can tell without unzipping. The data is `bytea`, since
  nothing queries inside a snapshot. RLS is on with no policies.
- **`snapshot_id` is `ON DELETE RESTRICT`.** The service removes a snapshot
  only when no sent resume uses it.
- **`job_applications.sent_resume_id`** is a composite key
  `(sent_resume_id, applicant_id)` to `sent_resumes (id, applicant_id)`, so
  the database refuses another user's sent resume. The job posting is checked
  in Python (`queries/applications.py`, `sent_to_job`). `NULL` means the user
  applied with no resume.
- **A row changes once, at most.** Freezing an upload swaps its
  `storage_path` for a `snapshot_id`. The content never changes.
- **Repeats merge by a hash taken before rendering**: the view, the template
  id, the page settings (when they differ from Jake's page) and the header's
  identity text. The name is not in the hash, since it is not printed.

## The snapshot

It holds what `render(view, identity, template)` reads, at the moment of
sending: `v` (format version), `template`, `identity`, `view`.

- `identity` is the header from the profile at that moment. A later profile
  change does not reach it. It holds only what the page printed: a hidden
  header field is left out, and so are empty `location` and false
  `us_citizen`, so older snapshots keep matching.
- `view` is `dataclasses.asdict(ResumeView)`, with bullet text already
  resolved to the chosen variant and hidden items left out.
  `resume_view.view_from_json()` is its inverse, guarded by a round-trip test.
- An upload's snapshot adds `source: "upload"` and the file's `raw_text`. Its
  `view` comes from `bank_import.read(raw_text)` through
  `resume_view.view_from_reading`, in a fixed order with ids made from
  positions, so the same text always gives the same hash.
- **Re-rendering drifts only with the renderer.** `jakes.tex` is pinned by a
  byte-for-byte test, and a changed template gets a new template id while the
  old one stays in code. The body code and Tectonic's version are not pinned,
  so a line break can move in an old snapshot. That is accepted: the record is
  what was said, not the exact layout.

## Duplicates

- **Upload.** The text hash (`resumes.text_hash`) is sha256 of `raw_text`
  after Unicode NFKC and whitespace collapse. Case is kept. It is a text hash,
  not a file hash, because each PDF export writes new metadata. The same words
  in a new layout also match. A change of one letter does not. A scan with no
  text gets no hash. A partial unique index on `(applicant_id, text_hash)`
  stops two tabs from both winning. The upload extracts text before it writes
  to Storage, so a duplicate leaves no file. The answer is 409 "Duplicate
  Resume found: <name>". Import Updated Resume checks the other resumes only.
  A change to extraction or normalization makes old hashes stale, so a
  duplicate can get through. It never blocks a real new resume.
- **Generate.** `POST /applicants/{id}/built-resumes` plans the new resume's
  choices without writing, builds its view, and compares it with the live view
  of each existing built resume. A match asks the user to confirm ("You
  Already Have This Resume"). Confirm sends `allow_duplicate`. Nothing is
  stored to compare against, because an edit in the editor or the bank changes
  a resume's content. Tailor's own Generate skips the check.

## Flows

1. **Download** (the editor) keeps nothing. `GET .../built-resumes/{rid}/render`
   returns the PDF as base64 with `missing_characters`, and `.../docx` returns
   the Word file. The user is warned before download about a character the
   font lacks.
2. **Apply Now** opens the employer's page and, unless the extension is
   connected (it records the resume itself), asks "Did You Apply?". The
   user picks the resume sent (or "No Resume", or uploads one). `POST
   .../sent-resumes` requires `job_posting_id`. An uploaded resume writes a
   row with its `storage_path`. A built resume renders once, gets or creates
   the snapshot (`INSERT ... ON CONFLICT DO NOTHING`), and writes a row with
   `snapshot_id`. Nothing goes to Storage. A repeat for the same posting and
   snapshot returns the last row.
3. **Mark applied.** `POST /jobs/{job_id}/applied` takes an optional
   `{"sent_resume_id"}`. It must be this user's and linked to this posting
   (else 404). It sets the stage and `sent_resume_id` in one upsert. A second
   call keeps the first `applied_at`. With no `sent_resume_id` key, the
   existing link stays. `null` clears it.
   The Tracker's **Select Resume** and **Change Resume** use the same two calls
   as "Did You Apply?" (`recordApplied`), so the copy kept is the resume as it
   is on that day. The page then shows the day of the application, not of the
   pick, and hides a pick that was replaced (`sentFiles`).
4. **Auto apply.** The extension's resume route
   (`POST /applicants/{id}/applications/{job_id}/resume`) calls
   `send_built` or `send_uploaded` and sets `sent_resume_id` in the same
   commit. It answers the file as base64 bytes, which suit a form's `File`.
5. **Open a sent resume.** `GET /applicants/{id}/sent-resumes/{sid}/file`
   answers a signed URL for a file row (`?download=false` opens it in the
   browser), or, for a snapshot row, a re-rendered PDF as base64 with
   `rebuilt` and `original_text`. Nothing is stored. View Resume on the
   Applications list and an application's page uses it, and fetches the file
   only on click.
6. **Delete.** Removing a sent resume removes its snapshot if no other row
   uses it, or its file if `file_in_use` says nothing does. Deleting a built
   resume changes nothing for sent resumes. Unsaving an application keeps the
   sent resume.
7. **Freeze an upload** (`sent_resumes.freeze_upload`). When an upload is
   replaced or deleted, its sent resumes become snapshots first:
   1. Find the sent resumes whose `storage_path` is the row's file. None: stop.
   2. Read `raw_text` with `bank_import.read`. No text, or no entries and no
      skills: keep the file.
   3. Build and get-or-create the upload's snapshot.
   4. Set `snapshot_id` and clear `storage_path` on those rows.
   5. The route commits the freeze with the replace or delete, so both happen
      or neither does. The file goes only after the commit, when
      `file_in_use` says nothing uses it. A failed removal orphans a file but
      loses no record.

   Replace runs the freeze before the new file uploads, so a failed freeze
   stores nothing.

## Replies by resume

The Resumes page shows, for each resume sent, how many applications got a
reply and an interview (`GET /applicants/{id}/resume-replies`,
`queries/tracker.py`, `fetch_resume_replies`).

- Only applications at applied or later count. A reply is interviewing, offer
  or rejected.
- **No stage history is stored.** An interview is the stage interviewing or
  offer now, or rejected with an accepted interview or assessment event, as the
  Tracker's steps show it. An application moved
  from Interviewing to Rejected by the stage menu with no event does not count
  as interviewed.
- A built or uploaded resume is grouped by its id and shows its current name.
  A replaced upload keeps its id, so both files count in one row.
- Every tailored resume counts in one row: each is for one job, and the resume
  it was made from is not stored. A deleted resume groups by the name it was
  sent under, a deleted tailored one too.
- A row with fewer than 5 applications shows no percentage
  (`(seeker)/resumes/replies.ts`).

## Rules to keep

- Every send has a `job_posting_id`. Only sends write rows.
- Never store a PDF per send. One unchanged resume sent to 40 postings must be
  one snapshot.
- Old rows with a PDF or Word file in Storage and no snapshot are valid and
  open through the file branch. A PDF cannot be turned back into a snapshot.
- Hash and normalization code live in one place. Say so in the docstring of
  `routers/resumes.py` when changing them.
- Apply's own file route (`POST .../sent-resumes/file`) is inherited from
  upstream and not used by HireLoop's extension.

## Tests to keep

- `view_from_json(asdict(view)) == view` with GPA, dates, coursework and a
  variant bullet.
- Two sends of unchanged content: two sent resumes, one snapshot, no Storage
  upload. A changed bullet makes a new snapshot.
- A snapshot's PDF text matches the sent view.
- Deleting the last sent resume of a snapshot removes it. Deleting one of two
  keeps it.
- The CHECK refuses a row with both or neither of `storage_path` and
  `snapshot_id`.
- `POST .../sent-resumes` with no `job_posting_id` is 422.
