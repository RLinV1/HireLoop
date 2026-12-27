## Why

A user who finds a job outside HireLoop can track it only by filling its form, and the
Tracker keeps no description for it (RLinV1/HireLoop#429, part 2).

## What Changes

- An added job keeps the description its user sent, for that user only.
- The Tracker has Add Job: a link, a title, a company and an optional description.
- The extension's panel has Add to Tracker, which saves the open job without filling it.
- Cover letters, drafted answers, interview prep, connections and the extension's ATS
  score read the user's own description.

## Capabilities

### New Capabilities

### Modified Capabilities

- `tracker-board`: Add Job, and the description on an added job's page.
- `extension-autofill`: Add to Tracker.

## Impact

One nullable column, `job_applications.description` (migration `b9e4c1a7d358`),
`POST /jobs/added-by-link`, the Tracker and the extension's panel. The server never opens
the link. Tailor and the website's ATS score still take listed jobs only.
