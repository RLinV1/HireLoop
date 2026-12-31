# 2026-12-31: numbers for documents that share a name

## What changed

- `backend/app/services/document_names.py` is the one rule for the name of a new document. `free_name` takes the applicant's lock, reads the names of their resumes, letters and transcript, and gives `Name_2`, `Name_3` when the name is taken.
- Used by resume upload and replace, transcript upload, every way a cover letter is made, Generate, copies and Tailor.
- Copies were "Name (Copy)", "Name (Copy 2)". They now follow the same rule. Old copies keep their names.

## Decisions

- One or two digits after `_` count as a number (`Resume_2` goes on to `Resume_3`). Longer ones do not, so `Resume_2026` becomes `Resume_2026_2`, never `Resume_2027`.
- Names are compared across every kind of document, because the request was about the user's documents as a whole.
- The same text twice is still a 409.
- Rename is left alone: the user typed that name on purpose.
- An employer sees the number, because the file is attached under its saved name.

## Left

- `app/scripts/import_apply_profile.py` (a developer's script) does not use the rule.

## Pick up

`backend/tests/test_document_names.py` holds the cases.
