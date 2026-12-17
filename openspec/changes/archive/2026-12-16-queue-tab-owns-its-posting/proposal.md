## Why

Auto Apply remembers one job per browser tab. If the applicant moved that tab to another job posting or another site, the extension still credited drafts, saved answers, fill counts and the Submit to the queued job. So a submit on a different job posting could mark the queued job as Applied, and the queue could count a fill of a page that was not its form.

## What Changes

- A queue tab now speaks for its job only on that job's own pages: a site the queue let it fill and, on hiring systems whose address names the job posting (Greenhouse, Lever, Ashby, Rippling, Workable, iCIMS, Oracle, Workday), the same posting id. The check is `ownsPage` in `extension/src/queue.js`, and `openJob`, `isQueueTab` and `filled` take the page's address.
- The page at the time of the Submit press decides, so a thank-you page on another site still counts for the queued job.
- On any other page the extension treats the tab as one outside the queue: drafts and answers are kept by the page's own link, and a Submit is tracked as its own application.
- Another job posting on the same hiring system is no longer filled automatically in that tab (the tab remembers one posting id per site).
- Known limit: moving from one hiring system to a different hiring system still counts as the job's own form, because careers pages lead there on purpose.

## Impact

- `extension/src/queue.js`, `extension/src/background.js`.
- `extension/test/queue.test.js` (two new tests).
- `extension/README.md` (Auto Apply).
