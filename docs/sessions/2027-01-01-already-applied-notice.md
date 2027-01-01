# 2027-01-01: The extension says when a job was already applied to

- Raymond asked for it ("like simplify"). `POST /autofill/applied` plus a notice on the job's page and a line in the panel (OpenSpec `already-applied-notice`).
- Trigger: `chrome.tabs.onUpdated` in `background.js` (an address change or a finished load). No content script is registered and no permission added.

**Decided:**
- The server matches by exact link or `same_job_where` (and a merged posting's), never the bare link: many postings differ only in the query.
- Only addresses with two path parts or a query are sent, so a company's list of jobs is not.
- Answers are kept 15 seconds, and dropped when the extension itself tracks a job, so a submit is not reported stale.
- A POST, so the address is in no URL or log.

**Left:** company careers pages that only embed a hiring system's form get no notice (their address is not a hiring system's). The backend tests need Postgres and were skipped locally. The `port-sync` agent was not run: the apps do not call the route and do not show the landing privacy page.

**How to pick up:** `noticeApplied`, `appliedFact` and `drawApplied` in `extension/src/background.js`; `applied_to_page` in `backend/app/queries/applications.py`.
