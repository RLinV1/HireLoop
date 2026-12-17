## Why

A company with no brief showed "HireLoop has no notes on {name} yet." on its job's Company tab. That line is noise. Notes should show only when there are real ones.

## What Changes

- The Company tab no longer says it has no notes.
- A job whose Company tab would hold nothing (no brief facts, no posting text, no website, no Possible Connections) shows no Company tab. `?tab=company` then opens the Overview.

## Impact

- `frontend/src/app/(seeker)/jobs/[jobId]/`: `company-tab.tsx`, `job-page.tsx`, `job-tabs.tsx`, new `company-content.ts`.
- No backend, Android or extension change. Android has no company notes screen.
