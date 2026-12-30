# Rank known connections by the job

## Why

People You Know listed the 10 newest connections at a company. At a large
company a recruiter or an engineer on the same kind of team could be hidden
behind newer, unrelated people, and nothing said who could help with this job.

## What Changes

- Imported people at the company are ordered by how their job title relates to
  the posting: recruiters, then likely hiring leads, then people with the same
  job or in the same field, then everyone else, newest first within each group.
- Each related person carries a badge and a short reason.
- The ranking uses fixed rules over the imported job title. No model, no
  request to LinkedIn and no new stored data.

## Impact

- Affected specs: job-connections
- Affected code: `backend/app/services/connections.py`,
  `backend/app/queries/linkedin_connections.py`, the job's People You Know list
