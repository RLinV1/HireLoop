# 2027-01-01: Oracle's emailed code step

## What changed

Raymond asked that on Oracle's "Confirm Your Identity" step HireLoop type the
emailed code and press Verify (on a BNY job, the panel only showed the code).

- `code.js` reads Oracle's six `pin-code-N` boxes as one code box.
- The server counts mail from the tracked company of an Oracle page as for that
  page (`page_jobs` in `gmail_codes.py`).
- The wait starts when HireLoop fills Oracle's email step (`codeWait`).
- Verify is pressed on that step in a tab where Fill was pressed, also after the
  envelope, under Create Accounts and Sign In for Me.
- The panel's code line names only the sender's domain; the full sender is the
  title. A display name can be faked.
- Gmail is now read at three times: after a Create Account form, after Oracle's
  email step, and on an envelope press.

## Decisions

- Two tracked companies on one Oracle host and site: none counts.
- The company is matched on the sender (name or domain), never the subject.
- Two Oracle tabs within 15 minutes type no code by themselves (`sharedSystem`,
  kept); the envelope is the way then.
- Oracle's form presses only a button that says Verify, never Continue.

## What is left

- Not tried on a real Oracle page. The box markup comes from Oracle's public page
  script.
- Check the port-sync agent for the website text.

## How to pick up

`extension/test/oracle-code.test.js` holds the cases.
