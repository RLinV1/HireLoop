## Why

On Oracle's "Confirm Your Identity" step HireLoop only showed the emailed code to copy. Raymond asked for it to type the code and press Verify (2027-01-01). The six code boxes were not found, Oracle's mail comes from the company's own domain, and nothing started the wait.

## What Changes

- Oracle's six boxes are read as one code box.
- Mail from the tracked company of an Oracle page counts as for that page.
- Filling Oracle's email step starts the wait, and Verify is pressed on the code step.
- The panel's code line is shorter.

## Capabilities

### Modified Capabilities

- `extension-autofill`

## Impact

`extension/`, `backend/app/services/gmail_codes.py`, `gmail_reading.py`, the Gmail code route, and the website's privacy, terms and setting text. No migration.
