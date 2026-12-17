## Why

The 2026-12-16 audit found three client inputs the server kept or read with no limit:

- A resume or document upload kept the browser's file name as given. A name with a folder path (some browsers send `C:\Users\...\resume.pdf`), control characters or thousands of characters was stored and shown on every screen and in the download's name.
- `POST /applicants/{id}/resumes` took any number of `removed_skills`, of any length, and saved each one in the student's removed-skills list.
- `GET /applicants/{id}/applications/next` took any number of `skip` and `only` job ids and put them all in one query.

## What Changes

- `stored_files.upload_name` keeps an upload's own name without a folder path or control characters, at most 255 characters with its extension kept. Resumes (upload and Import Updated Resume) and documents use it.
- A resume upload with more than 500 removed skills, or one longer than 200 characters, is refused with 422 before the file is read or stored.
- `skip` and `only` take at most 100 ids each (422 past it). The extension sends its open tabs (five) and the jobs picked on Up Next (50).

## Impact

- `backend/app/services/stored_files.py`, `routers/resumes.py`, `routers/documents.py`, `routers/auto_apply.py`, `routers/CLAUDE.md`, and tests in `test_upload_name.py`, `test_bank_import.py`, `test_auto_apply_routes.py`.
- No migration. Names already stored stay as they are.
