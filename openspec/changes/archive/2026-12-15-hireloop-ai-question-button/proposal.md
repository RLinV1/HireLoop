## Why

The side panel drafted every written question on its own, spent the daily
drafts on answers nobody asked for, and asked the applicant to copy them into
the form. It also carried boxes they did not use there: Ask Claude, Track this
application and Possible connections. **View** on a resume opened the web app,
which asked them to sign in again.

## What Changes

- Each empty written question on the page gets an **Autofill with HireLoop AI**
  button inside its box. One real press drafts that one answer into the box.
- No button on cover letters, on questions that check for a bot, or in a box
  that already has text.
- The side panel only lists the written questions. Ask Claude, Draft answer,
  Insert into form, Track this application and Possible connections are gone.
  Auto-track still adds a job when the applicant submits it.
- **View** opens the resume file itself, with no web sign-in.
- The model's trailing "missing: ..." note is cut out of a drafted answer.
- The extension calls the model "HireLoop AI".

## Impact

- `extension/`, `backend/app/routers/autofill.py`, `backend/app/services/autofill.py`
- No database migration
