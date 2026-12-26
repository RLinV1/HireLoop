## Why

Once an application moved to Interviewing, HireLoop had the posting, the resume that was sent and the user's experiences, but offered no help (#332).

## What Changes

- An Interview Prep tab on an application in Interviewing: likely questions, the user's own experiences that answer each, what they wrote in the application, and questions to ask.
- The writer chosen in Settings > AI Models writes it. Claude does it with two new MCP tools.

## Impact

- `backend/` and `frontend/`.
- Migration `a7d3e9c5f284` adds `job_applications.interview_prep`. It must be applied before the deploy.
