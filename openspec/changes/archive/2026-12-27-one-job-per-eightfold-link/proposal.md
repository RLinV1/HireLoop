# An Eightfold form is the job it belongs to

## Why

Eightfold gives a posting and its application form two different addresses. HireLoop did not know they were one job, so submitting the form added a second job to the Tracker.

## What Changes

- HireLoop reads the job's id from Eightfold's posting, form and listing addresses, and compares the host and the id.
- This covers saving and tracking a job by its link, the resume and ATS score lookup, and the import of scraped jobs.
- Second jobs that are already on a Tracker stay. Removing them is out of scope.

Pull request: `fix(api)`.

## Impact

- `backend/app/queries/applications.py`, `backend/app/queries/autofill.py`, `backend/app/scripts/import_jobs.py`
