## Why

A third security audit found two ways a stranger's text could stall the API, and four GitHub Actions not pinned to a commit.

## What Changes

- Read an email's HTML with the shared HTML reader, off the main thread.
- Collapse every kind of space in an uploaded file, split lines at 2,000 characters and end the text at 100,000; parse uploads off the main thread.
- Pin the four Actions and test that every Action is pinned.

## Impact

- `gmail_reading.py`, `text_extraction.py`, `bank_import.py`, `ci.yml`, `gmail-mailpit.yml`.
- Resumes and letters read as before, except text past 100,000 characters is dropped.
