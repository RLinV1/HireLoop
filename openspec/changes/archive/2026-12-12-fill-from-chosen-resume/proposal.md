# Proposal

## Why

Raymond: the fill "should use the resume I have designated or starred and
match that instead of what I put in HireLoop". The extension filled name,
contact, jobs and schools from the profile and the whole experience bank,
so a form could disagree with the resume file attached to it.

## What Changes

- `GET /autofill/me` takes `page_url`, `resume_kind` and `resume_id` and
  answers the data as the resume the form gets shows it:
  - an upload's header (name, email, phone, place, LinkedIn, GitHub,
    website) over the profile's (`services/resume_contact.read_contact`,
    rules only, no model). A built resume's header prints the profile, so it
    keeps the profile.
  - only that resume's entries and skills: an upload's own (ADR 0004), or
    the ones a built resume shows, in its order. A resume with no entries
    keeps the whole bank.
  - `from_resume` and `bank_from_resume` say what came from the resume.
- Application answers (work authorization, EEO, address, how you heard)
  stay the profile's.
- The extension asks for the tab's resume (the panel's switch, else the
  server's pick for the page). Switching resume in the panel blanks the
  text fields the old resume filled (unless the user changed them) and
  fills again. The panel says "Your name and contact details come from
  <resume>".

Pull request: `feat(extension): fill from the starred or chosen resume`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extension-autofill`: where a form's name, contact, jobs and schools come from.

## Impact

- `backend/app/routers/autofill.py`, `services/resume_contact.py` (new),
  `queries/autofill.py`, `schemas/autofill.py`.
- `extension/src/background.js`, `src/content/main.js`.
- No schema change.
