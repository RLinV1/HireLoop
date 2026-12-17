## 1. Closed postings

- [x] 1.1 Read an iCIMS job search with `notFound=1`, and a Greenhouse company board with `error=true`, as closed in `extension/src/content/job.js`, and never a Greenhouse job page
- [x] 1.2 Test in `extension/test/queue.test.js`: "a posting its hiring system says is closed is known, and only then"

## 2. Work authorization

- [x] 2.1 Answer "will you in the future require authorization to work" as sponsorship in `extension/src/content/matcher.js`
- [x] 2.2 Answer "permanently authorized to work" from whether the applicant can work without sponsorship
- [x] 2.3 Test in `extension/test/live-questions.test.js`: "needing authorization later and being authorized for good are not today's authorization"

## 3. Check and docs

- [x] 3.1 Run `npm test` and `npm run lint` in `extension/`
- [x] 3.2 Update the Closed bullet in `extension/README.md` and add the session note in `docs/sessions/`
