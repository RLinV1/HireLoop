## Why

The ATS score names the missing keywords for one job at a time. It does not
say which skills keep coming up across the jobs a user saved (issue 331).

## What Changes

- The Experiences page gets a card, "Skills Your Saved Jobs Ask For": the
  skills that two or more saved jobs ask for and the user's experiences do not
  show, most asked for first, at most 10.
- Each skill opens the saved jobs behind its number and has an Add to My
  Experiences button. The card says to add a skill only if the user has
  really used it.
- The card says how many saved jobs have no skills list yet and leaves them
  out of the count.
- New route `GET /applicants/{id}/bank/missing-skills`.

## Capabilities

### New Capabilities

- `experiences`: what the Experiences page shows beside the user's entries.

## Impact

Backend (`services/missing_skills.py`, `queries/applications.py`,
`routers/bank.py`) and the Experiences page. It reads only the keywords
already stored on each posting. No model call, no migration, no new
dependency, no new outbound call.
