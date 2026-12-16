## Why

After the applicant presses Submit, the service worker reads the tab again at 5 and 15 seconds, and on each page load, in case a full-page submit took the content script away. That re-read checked every frame's words with no memory of what the page said before the press. So a form whose help text says "Once you've successfully submitted your application…", or an ad frame that says "You've successfully applied", counted as a confirmation even when Submit failed validation and the page never moved. The job was then tracked as Applied, its answers were saved and the Gmail "submitted" notice went out; in an Auto Apply tab the job finished as submitted and left the queue.

## What Changes

- At the press, the content script tells the worker how often the page's words already said the application went in (`onAttempt({count})`), and the worker keeps that with the pressing frame's address and the tab's address (`attempt` in the pending note).
- The worker's re-read (`checkTab`) uses `submitted.frameConfirms`: a hiring system's confirmation address still counts anywhere; words count on the pressed page only when it now says it more often than before, on a new page of the same site, or on the tab itself once it has moved to a new address. Another site's frame never counts by its words.
- The in-page watcher counts the same way: help text the page had before the press no longer hides a thank-you that appears after it.

## Impact

- `extension/src/content/submitted.js`, `src/content/main.js`, `src/background.js`.
- `extension/test/submitted.test.js` (new unit and worker tests), `test/helpers.js` (the stand-in `chrome.scripting`).
- `extension/README.md` (Auto-track).
