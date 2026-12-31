# 2026-12-31: tabs on an application's page

## What changed

- Tabs under the job's header: Progress, Events, Answers, Interview Prep, Job Description, Connections.
- Progress is the home: one status line in place of the tall card, the notes, and the other tabs in short.
- `frontend/docs/screens.md` ("Application page") says what each tab holds.

## Decisions

- The tab once called Overview is Job Description, since Progress is now the overview. Its `?tab=job` stays.
- The timeline and Apply By moved to Events, where dates are changed. The match ring of a closed posting moved to Job Description.

## Left

- Nothing open.

## Pick up

`frontend/src/app/(seeker)/applications/[jobId]/your-application.tsx` and `tab-panes.tsx`.
