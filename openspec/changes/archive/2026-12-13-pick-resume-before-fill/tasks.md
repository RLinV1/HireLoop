## 1. Server

- [x] 1.1 Move the resume pick and its bank view out of `GET /autofill/me` into `services/picked_resume.py`
- [x] 1.2 `POST /autofill/draft` writes from the resume the form gets (`resume_kind`, `resume_id`, `page_url`)
- [x] 1.3 `claude_requests.resume_kind`, `resume_id` (migration, checked offline with `--sql`); kept only when the resume is the applicant's
- [x] 1.4 `get_pending_questions` gives each form's resume and its experience; the answer prompt says to use it

## 2. Extension

- [x] 2.1 Side panel picker "Resume for this job" before Fill, kept per tab
- [x] 2.2 Drafts and Ask Claude send the tab's resume (picked, else the form's own)
- [x] 2.3 Auto Apply sets a queued job's tab to Up Next's resume before the fill

## 3. Checks

- [x] 3.1 Extension tests: picker, service worker requests, queue order
- [x] 3.2 Backend tests: drafts and Claude's forms read the picked resume; another applicant's resume is never kept
- [x] 3.3 Docs: `docs/extension-resume.md`, `extension/README.md`, session note
