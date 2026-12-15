## Why

Possible connections help after an application is sent, when the applicant
wants someone to follow up with. They showed before that, and the extension
showed them in the middle of filling a form. A job tracked from the extension
that the Jobs page doesn't list had none at all.

## What Changes

- The web app shows Possible Connections only once the applicant has applied,
  on the job's Company tab and on the application's own page.
- They also work for a job the applicant tracks that the Jobs page doesn't
  list, or one that closed after they applied. Nobody sees another applicant's.
- `POST /autofill/connections`, used only by the extension's old section, is
  removed.

## Impact

- `backend/app/routers/connections.py`, the job and application pages
- Merge after the pull request that takes the section out of the extension
- No database migration
