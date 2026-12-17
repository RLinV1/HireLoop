## 1. Workday

- [x] 1.1 Open a Workday posting on `/apply/applyManually` in `formUrl` in `extension/src/queue.js`
- [x] 1.2 Report a Workday posting that does not exist as closed, only on a job's own address (`extension/src/content/job.js`)
- [x] 1.3 Add `drawn` to `extension/src/content/workday.js` and wait up to 30 seconds for it in `extension/src/content/main.js`
- [x] 1.4 Tests: "formUrl: a Workday posting opens on its application, whatever its address looks like" and the Workday case in "a posting its hiring system says is closed is known, and only then" in `extension/test/queue.test.js`; "an application page counts as drawn once its own part is there, not at the header's first control" in `extension/test/workday.test.js`
- [x] 1.5 Run `npm test` and `npm run lint` in `extension/`

## 2. Docs

- [x] 2.1 Update `extension/README.md` and add the session note in `docs/sessions/`
