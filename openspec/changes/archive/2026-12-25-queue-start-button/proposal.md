## Why

Two ways to start an application left the user unsure where it stood (2026-12-25):

- A queued job on the Auto Apply page showed an empty Status cell, and its menu offered only Change Resume, I Already Applied and Remove From Queue. The one way to start it was to tick its box and press Auto Apply in the bar that then appears.
- Pressing Apply Now opened the company's form but recorded nothing until the user said they had applied, so the job was not on the Tracker while they filled it in.

## What Changes

- A queued row's Status cell and its menu hold **Start Applying**, which opens that job's form through the extension.
- **Apply Now**, Apply Manually and Tailor's Open the Application put the job In Progress on the Tracker at the click. A saved job moves there; a queued, applied or later one keeps its stage.
- New `POST /jobs/{id}/started` for it.

## Impact

- `backend/app/routers/applications.py`, `backend/app/queries/applications.py`.
- `frontend/src/app/(seeker)/auto-apply/`, `frontend/src/app/(seeker)/jobs/`, `frontend/docs/screens.md`, `docs/job-pipeline.md`.
- No database or extension change.
