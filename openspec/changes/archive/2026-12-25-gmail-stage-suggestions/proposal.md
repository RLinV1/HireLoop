## Why

Users had to move every application by hand when an employer wrote (#329).

## What Changes

- Off by default: HireLoop reads new application emails from the user's own Gmail with Google's read-only permission, and suggests Applied for a confirmation and Rejected for a rejection.
- The Applications Tracker shows each suggestion with the email it came from. One press accepts or dismisses it.

## Impact

- `backend/` and `frontend/`.
- Migration `c1f7b4e8d295` adds columns to `gmail_connections` and `application_events`. It must be applied before the deploy.
- New calls to `gmail.googleapis.com`, listed in `selfhost/NO-PHONE-HOME.md`.
