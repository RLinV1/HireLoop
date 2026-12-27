## Why

The public job lists now cover every major, but 66% of their recent jobs matched no
role, so the Role filter could not find them (RLinV1/HireLoop#429, part 1).

## What Changes

- 22 new roles, such as Attorney, Paralegal, Policy Analyst, Consultant, Customer
  Service Representative, Administrative Assistant, Technician and Retail Associate.
- More titles match the roles there already are.
- A title that names no role gets one from a word for its field ("Retail Team Member").

## Capabilities

### New Capabilities

- `job-roles`: which roles a job's title gives it.

### Modified Capabilities

## Impact

`backend/app/services/role_resolver.py` and one migration that adds rows to `job_roles`.
Stored jobs get their new roles when their board or list is next imported.
