# Roles for every major

- 22 new roles and many aliases, for the jobs the public lists bring in. Of 17,226 recent titles, 17% now match no role, down from 66%.
- `FIELDS` in `role_resolver.py` is new: a word such as "legal" or "retail" gives a role only when the title names none. As plain aliases these words put software jobs in the wrong filter.
- Migration `d7e2b9c4a610` adds the rows. It must run before the new code: the resolver refuses aliases for roles the database lacks.
- A search took at most 60 roles and there are now 71, so the limit is 100 (`MAX_ROLES`, `shared/app-contract.json`).
- Still unmatched: titles such as "Team Member", "Project Engineer" and "Test Engineer", and French titles.
- Left: company examples for the new roles in onboarding's preview (`preview-jobs.ts`, which falls back to general ones), onboarding tiles, and the extension part of RLinV1/HireLoop#429.
