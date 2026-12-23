## Why

Raymond wants Auto Apply to submit the jobs he swipes right on ("it should auto submit for u for these jobs") and to tick a form's accept-terms boxes, on by default and set in the app itself ("no it should be default on", "this should be on the actual app"). He also wants the swipe deck on the website as an experimental feature that a user ticks on in Settings. The server needs to hold those three choices, hand them to the extension, and keep a record of which boxes were ticked on each application.

## What Changes

- A per-applicant `auto_apply_settings` row: `submit_for_me` (on), `tick_terms` (on) and `swipe_deck` (off). No row means those defaults.
- `GET` and `PUT /applicants/{id}/auto-apply/settings`, owner only.
- `GET /autofill/me` carries the settings as `auto_apply`, so the extension reads them with the data it already loads.
- `PUT /applicants/{id}/applications/{job}/fill` takes the labels of the boxes the extension ticked (`ticked`, at most 20 per report, 300 characters each). They are kept on the application as `ticked_consents` (at most 30, no repeats) and listed with it.

Pull request: `feat(backend): Auto Apply settings and the boxes it ticked`.

## Impact

- `backend/alembic/versions/c8e2f4a7b915_auto_apply_settings.py`, a new model, schema, service and router, the autofill `me` data, the fill route and the applications list.
- The extension, website and apps read these in later changes.
