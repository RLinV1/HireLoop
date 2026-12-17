# 2026-12-16: Upload names and unbounded request lists

Raymond: "Keep working on auditing and fixing any problems with hireloop", "Fix or improve anything and open prs".

## What we found

- Resume and document uploads stored the browser's file name as given: a folder path, control characters or any length.
- `POST /applicants/{id}/resumes` saved any number of `removed_skills`, of any length.
- `GET /applicants/{id}/applications/next` took any number of `skip` and `only` ids.

## What changed

- `stored_files.upload_name` (no path, no control characters, at most 255 characters, extension of up to 10 characters kept). Used by resume upload, Import Updated Resume and documents; a document with no name left falls back to `{kind}{ext}` as before.
- 422 for more than 500 removed skills or one over 200 characters, checked before the file is read.
- `Query([], max_length=100)` on `skip` and `only`; FastAPI applies it to the list's length.

## Checked

- Full backend suite against Postgres: 4182 pass, 144 skipped. With the app changes taken out, the four new route tests fail. `ruff check .` passes.
