## Why

On a live Ashby posting the extension filled the phone field with
"1797067080756". The test applicant's resume header holds the email
jordan.rivera.1797067080756@example.com, and the contact reader
(`services/resume_contact.read_contact`), which the fill now uses for name
and contact details, took the digits inside the email as a phone number.

## What Changes

- The reader removes emails and web addresses from the header before it
  looks for a phone number.

## Impact

- `backend/app/services/resume_contact.py`, a test in
  `backend/tests/test_autofill_helper_unit.py`.
