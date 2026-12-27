## Why

A user can add any job by its link, but could not tailor a resume to it or see its resume score. Add to Tracker also saved the page's menus and footer as the job's description.

## What Changes

- Tailor My Resume and the ATS Score work on a job the user added, from their own title and description. Its keywords are kept on their application only.
- `/jobs/{id}` for a job the user added opens its Tracker page.
- Add to Tracker saves the job's text without the page's menus, footers, forms and cookie notices.

## Impact

- Migration `c4d8f2a6b913`: two nullable columns on `job_applications`. It must run before the new code.
- Backend: `postings.for_resume`, Tailor, keyword match, ATS score, built resumes, the MCP tailoring tool.
- Website: the Tracker's application page, Tailor and the job page. Extension: `src/content/job.js`.
