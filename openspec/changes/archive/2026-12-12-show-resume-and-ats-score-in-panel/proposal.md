# Proposal

## Why

Raymond asked for the extension to show, on a job application page, which
resume it uses and that resume's ATS score for the job. The panel showed
neither. The fill also attached only uploaded files and ignored a starred
built resume, so the starred resume was not always the one sent.

## What Changes

- New API routes for the extension (`backend/app/routers/autofill_resumes.py`):
  - `GET /autofill/resumes?page_url=`: every resume the extension may
    attach (uploads with a file, built resumes), the starred one marked, the
    one the form gets, and the saved posting the page belongs to.
  - `GET /autofill/resumes/{kind}/{id}/file`: an upload's file, or a built
    resume rendered as a PDF.
  - `POST /autofill/ats-score`: the ATS score of a resume against the open
    page. A page whose address matches a saved posting (a Workday apply step
    under its posting, with or without a locale segment) is scored against
    that posting's description; else against the page's own text.
- The resume a form gets is the one tailored to the page's saved posting,
  else the starred one (built or uploaded), else the newest upload. `GET
  /autofill/me` uses the same pick.
- The review panel has a "Resume and ATS score" box: the resume's name, a
  Starred or Tailored tag, View (opens it in the web app), a switcher, the
  score with missing keywords and tips, and Get AI suggestions. Switching
  holds for that tab only and re-attaches the file to the form's resume
  field.
- The popup's ATS score scores the tab's resume the same way.

Pull request: `feat(extension): show the resume and its ATS score in the panel`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extension-autofill`: which resume a form gets, the panel's resume box and
  its ATS score.

## Impact

- `backend/app/routers/autofill_resumes.py` (new), `routers/autofill.py`,
  `queries/autofill.py`, `services/autofill.py`, `schemas/autofill.py`.
- `extension/src/background.js`, `src/content/panel.js`, `src/content/main.js`,
  `src/popup/`.
- No schema change and no new outbound host.
