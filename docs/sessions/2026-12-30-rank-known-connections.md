# Known connections ranked by the job (2026-12-30)

Raymond asked for real connections related to each job.

- People You Know now puts recruiters first, then likely hiring leads, then
  people with the same job or in the same field, then the rest. Each related
  person shows why.
- The people are the ones the applicant imported from LinkedIn. HireLoop still
  never reads LinkedIn, and no model sees the names or titles.
- The rules read one job title per person (`job_fit` in
  `backend/app/services/connections.py`). A title such as "Member of Technical
  Staff" names no field, so that person stays in the last group.
- Ranking reads the newest 1,000 people at a company, then keeps 10.

Left: the database tests run in CI, not on this machine.
