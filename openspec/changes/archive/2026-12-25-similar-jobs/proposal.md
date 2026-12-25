## Why

A job's page is a dead end: to find another role like it, a user goes back to
the Jobs page and searches again.

## What Changes

- A job's page ends with up to four similar open jobs, picked by the stored
  posting vectors. No model is called.
- New public route `GET /jobs/{job_id}/similar`. A signed-in applicant's token
  leaves out their tracked jobs and hidden sources.

## Capabilities

### Modified Capabilities

- `job-reading`: the job's page lists similar jobs.

## Impact

Backend (`queries/jobs/similar.py`, `routers/jobs.py`) and the job page. No
migration, no new dependency, no new outbound call. Stacks with no embeddings
(`EMBEDDING_PROVIDER=none`, the default) show no section.
