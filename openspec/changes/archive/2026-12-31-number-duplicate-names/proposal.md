# Number documents that share a name

## Why

Two different resumes saved as `Resume.pdf` show as the same name everywhere, so the user cannot tell them apart. Raymond asked that a duplicate name get a number, like `_2`.

## What Changes

- A new document whose name another of the user's documents already has is saved as `Name_2`, then `Name_3`, with its file extension kept.
- One rule on the server (`backend/app/services/document_names.py`) covers uploaded and replaced resumes, uploaded, typed and written cover letters, the transcript, and generated, tailored and copied resumes. Names are compared across all of them, for that user only, ignoring case.
- A copied resume is now `Name_2` instead of `Name (Copy)`, so there is one rule.
- The name is picked under the user's lock, so two uploads sent at once never take the same name.

A second upload of the same text is still refused, not numbered. Names people already have do not change. Rename still takes the name the user types, even one in use.

## Impact

- `backend/`: `services/document_names.py`, its callers. No migration.
- `frontend/`: onboarding shows the saved name.
