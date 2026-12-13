# Proposal

## Why

Raymond asked for HireLoop to suggest people he could reach out to for each
job: recruiters, the hiring team, people in the same role and alumni of his
school at the company. Nothing in HireLoop pointed to people, so every
outreach started from a blank search.

## What Changes

- A new service (`backend/app/services/connections.py`) that finds, for one
  job, without reading any other site:
  - the people and recruiting inboxes the posting itself names ("Recruiter:
    Jane Doe", "questions to jobs@acme.com"), leaving out privacy, legal,
    accommodation and no-reply addresses;
  - prebuilt people searches on LinkedIn for the company's recruiters, the
    team that hires for the title, people in the same role, and alumni of
    each school in the applicant's experience bank (at most 3), plus a web
    search of the employer's own site for team pages.
- New routes (`backend/app/routers/connections.py`):
  - `GET /jobs/{id}/connections` for a listed job (alumni only when signed in);
  - `POST /autofill/connections` for the page the extension has open (its
    saved posting when the address matches, else the page's text);
  - `POST /connections/note`: a short first note drafted by the large model
    from the experience bank, counted against the drafted-answer limit.
  - `POST /connections/search`: people found by a model that searches the
    web live, only when `SCOUT_ENDPOINTS_SEARCH` is set (Raymond: "we can
    integrate it with the ai models if they have live web search"). Each
    person comes with the page that names them; nothing is stored.
- The job page's Company tab gets a "Possible Connections" section, and the
  extension's side panel review gets a "Possible connections" section that
  loads when opened. Both open searches in a new tab and let a signed-in
  seeker draft a note to copy.

HireLoop never opens a search link, never reads LinkedIn, stores nothing new
and sends no message: the applicant sends every note themselves.

Pull request: `feat(jobs): suggest possible connections for each job`.

## Capabilities

### New Capabilities

- `job-connections`: possible connections for a job on the web app and in
  the extension, and the drafted note.

### Modified Capabilities

None.

## Impact

- `backend/app/services/connections.py`, `routers/connections.py`,
  `schemas/connections.py`, `queries/connections.py` (new); `app/main.py`.
- `frontend/src/app/(seeker)/jobs/[jobId]/` (Company tab), `src/lib/connections.ts`,
  `src/lib/connection-actions.ts`.
- `extension/src/background.js`, `src/content/panel.js`, `src/content/main.js`,
  `src/content/review.js`, `src/popup/sidebar.js`.
- No schema change and no new outbound call from the stack. The links point
  to LinkedIn and Google, which only the applicant's own browser opens.
