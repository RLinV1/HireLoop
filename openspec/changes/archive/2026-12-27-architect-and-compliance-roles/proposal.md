## Why

The review of 131 company job boards found jobs with no role (architecture, physician, biostatistics, regulatory affairs) and a few with the wrong one: a clinical social work intern under Healthcare Assistant, a formulation developer under Software Engineer and an insurance agent apprentice under Technician.

## What Changes

- Two new roles: Architect (buildings and landscapes) and Compliance Specialist, which takes compliance jobs from Paralegal.
- Physicians join Clinician, statisticians join Data Scientist, and scientists of every field join Research Scientist.
- Social work is Social Worker, licensed or not.
- Software, data, cloud and solution architects keep their technical roles.

## Impact

- `backend/app/services/role_resolver.py`, and migration `a8f3d5c7e214`, which must run before the new code.
