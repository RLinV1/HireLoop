# 2026-12-16: open Workday jobs on their application

Branch `fix/workday-application-page`.

## What changed

- `formUrl` in `extension/src/queue.js` sends a Workday posting
  (`*.myworkdayjobs.com` or `*.myworkdaysite.com`, a `/job/...` address
  ending in a requisition id) to `/apply/applyManually`. A locale or a
  query stays. A posting address that already ends in `/apply` is made
  `/apply/applyManually`. An address already deeper in the application, such
  as `/apply/useMyLastApplication`, and a company's list of jobs are left
  alone.
- `closedPosting` in `extension/src/content/job.js` knows Workday's "The page
  you are looking for doesn't exist". It applies only on a path with `/job/`,
  so a Workday page that is not a job's own address is not "closed".
- `drawn(doc)` in `extension/src/content/workday.js` says whether a Workday
  application page has drawn the application itself: an error box, or an
  `applyFlowPage` that holds a control. The header's Sign In button does
  not count. `fieldsSoon` in `main.js` waits up to 30 seconds (10 before) for
  it, and does not report fields until then.

## Decisions

- The applicant still signs in or presses Create Account. The extension
  never does either.
- Real Workday pages can show their own security check. HireLoop does not
  work around it; the applicant passes it. This is in the README.

## Left

- The addresses and pages came from real postings. Workday has many
  variants; a posting that does not end in a requisition id is opened as it
  is.
- `drawn` is true on any page that is not a Workday application, so other
  sites wait as before.

## Pick up

`npm test` and `npm run lint` in `extension/`. Tests: `queue.test.js` (the
address and the closed page) and `workday.test.js` (`drawn`).
