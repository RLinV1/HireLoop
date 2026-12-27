# Roles listed by popularity

- Role lists show Software Engineer first, then the roles with the most open postings (`role_options` in `backend/app/queries/jobs/facets.py`). Raymond asked for this order, instead of A to Z.
- "Popular" means open postings, not what users pick: too few people have signed up to rank 48 roles by picks. Bulk-posted roles such as Sales Representative and Nurse can rank high.
- The phone apps sorted by postings already. They now keep the server's order, so the rule lives in one place. With an older server they show that server's order.
- `job_roles.sort_order` stays in the database but nothing reads it.
- Left: the other parts of RLinV1/HireLoop#429 (roles and postings for more majors, the extension on unlisted jobs, more roles in view during onboarding).
