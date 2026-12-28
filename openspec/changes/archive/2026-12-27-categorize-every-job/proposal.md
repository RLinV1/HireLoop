# Every job has a category

## Why

On 2026-12-28, 3,001 of the live site's 13,895 visible jobs (22%) had no role, so the Role filter never showed them. 347 of those named a role the current words know: they had been imported before the words were added, and a job is filed again only when its board changes.

## What Changes

- More role words, and a last step of broad words ("Engineer", "Analyst", "Coordinator") read only when a title names no role and no field.
- Four new roles: General Engineer, Construction Manager, Environmental & Safety Specialist, and Other.
- A title that says nothing of the work ("Team Member", "Intern") is filed under Other, listed last.
- The jobs service files every listed job again when it starts, so new words reach all of them.

## Impact

- `backend/app/services/role_resolver.py`, `backend/app/scripts/import_jobs.py`, `backend/app/scripts/job_refresh.py`, `backend/app/queries/jobs/facets.py`
- Migration `f1c6a9e3d852` adds four rows to `job_roles`.
