# Add to Tracker shows only for jobs HireLoop doesn't have

## Why

The panel offered Add to Tracker on every page it could read: ordinary web pages, and jobs HireLoop already lists or tracks. It is only useful for a job posting HireLoop doesn't have.

## What Changes

- The button hides when the open page is a job HireLoop lists or the applicant tracks.
- It hides on pages whose address doesn't look like a job. Those addresses are never sent to the server.

## Impact

- `extension/src/popup/sidebar.js`, `extension/src/content/panel.js`. No server change: it reads `job_posting_id` from `GET /autofill/resumes`, which the panel already asks for.
