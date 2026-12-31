## Why

The Application Submitted pop-up came many seconds after the submit (Raymond's report on Workday, 2026-12-31). HireLoop opened it only once the server had saved the job, the answers and the resume, and only when Chrome said the page had finished loading. After a full-page submit it looked for the confirmation once at load, then only 5 and 15 seconds after the press.

## What Changes

- The pop-up opens as soon as the page says the application went in. It says "Saving it to your Tracker..." and changes to "HireLoop recorded it in your Tracker", with the link, once the server has it.
- If the server can't save it, the pop-up says so. Before, nothing opened.
- After a submit, HireLoop looks for the confirmation every second for 10 seconds, then at 15 and 25 seconds.
- When the site moves to another page within a minute, the pop-up opens there again, unless the person closed it.
- A job title with a coded `&amp;` shows `&`.

## Impact

Extension only: `background.js` and `job.js`. No server, app or permission change.
