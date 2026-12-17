## 1. Closed postings

- [x] 1.1 Add `closedPosting` to `extension/src/content/job.js` and report `closed` from `main.js`
- [x] 1.2 Have `extension/src/queue.js` tell the server the job is closed, set the closed badge and leave the job out of `run/status`
- [x] 1.3 Tests in `extension/test/queue.test.js`: the closed posting is known, the worker passes it on, it leaves the queue

## 2. Honest state

- [x] 2.1 Keep whether the server took each state, and send it again with the next report
- [x] 2.2 Report needs you when the applicant's data cannot be read, and when the server cannot name the applicant
- [x] 2.3 Add `countLeft` to `extension/src/content/fill.js`: no touched field is no form; only an email box is an account step
- [x] 2.4 Wait 45 seconds for an embedded form when the page has no fields of its own
- [x] 2.5 Tests: `countLeft` in `extension/test/fill.test.js`; the applicant, resend and submit cases in `extension/test/queue.test.js`

## 3. Check and docs

- [x] 3.1 Run `npm test` and `npm run lint` in `extension/`
- [x] 3.2 Update `extension/README.md` and add the session note in `docs/sessions/`
