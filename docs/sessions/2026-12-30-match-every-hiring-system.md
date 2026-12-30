# A listed job is recognised on every hiring system

- Raymond asked for the Workday fix on Oracle, iCIMS and every other job in the list.
- `backend/app/services/job_links.py` names a job by its hiring system's id. `docs/extension-resume.md` has the rules.
- Checked on all 3,974 links in the snapshot: 3,971 have an id in the path, the 3 BrassRing ones match by query, and no two listings share a name.

**Decided:** an Oracle job on two of a company's sites is one job, since Oracle numbers jobs per company.

**Left:** Jobright listings (600 of the 800 newest on the live site) link to jobright.ai, so the panel can't match them to the employer's page. That needs a match on company and title, which can hide the button on a different job with the same title.
