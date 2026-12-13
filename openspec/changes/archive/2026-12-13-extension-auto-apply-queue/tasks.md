## 1. Queue

- [x] 1.1 Open, fill, show, close and top up queue tabs (`src/queue.js`), with the fill and finish routes
- [x] 1.2 Report each fill's state from the content script and record the applicant's submit as submitted
- [x] 1.3 Fail a job with no web address or a page that won't load

## 2. Web app link and permission

- [x] 2.1 Bridge on the web app's address, answered only for that origin; web app client uses it
- [x] 2.2 Side panel Auto Apply section asks for the job-site permission in a click

## 3. Notices

- [x] 3.1 A submit tracked outside the queue asks the server for a Submitted email

## 4. Tests and docs

- [x] 4.1 Unit tests (`test/queue.test.js`, `no-remote`, `submitted`) and the Chromium end-to-end test (`test/browser/queue.mjs`) in CI
- [x] 4.2 Extension README, store listing, `docs/gmail-notifications.md` and a session note
