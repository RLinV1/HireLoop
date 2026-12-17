# 2026-12-17: simpler extension side panel

Branch `feat/simpler-extension-panel`. OpenSpec change `simpler-extension-panel`.

## What changed

- One main screen: the review layout, also before a fill (job, counts at 0,
  Resume and ATS score, one big **Fill** button). Drawn in the side panel
  from the tab's address and title only; opening it never fills or touches
  the page. Resume and score use the existing `resumes`, `chooseResume` and
  `atsScore` messages (no page text before a fill, so the score uses the
  saved posting or the title).
- The one button sits right under the counts, 48px tall. While a fill runs it is
  disabled, grey and reads **Filling…**. `review.js` wraps `ns.running` so
  every run, including a Workday step that fills itself, sends `fillBusy`
  to the panel without touching `main.js`.
- **End review** is gone. Before, it ran `onClose` (removed question
  buttons and marks, stopped the Workday follower). Now the same `onClose`
  runs when the panel closes (port disconnect), on `reviewReset`, and the
  page's own unload ends the content script. A new Fill removes old question
  buttons. Marks stay on the page until the panel closes. Auto Apply's queue
  never used End review.
- Settings holds the Track, Autofill button and Auto Apply checkboxes. Auto
  Apply ticks through `chrome.permissions.request` in the click and
  `autoApplyAllowed`; unticking removes `https://*/*` and the web app's
  pattern, never the server's.
- Descriptions cut to one sentence. The old pre-fill resume picker and ATS
  card are removed (`resume-pick.js`, its test).

## Review fixes

- Before a fill the score shows only when the server scored a saved posting
  (`job_posting_id`); otherwise "Fill to see your ATS score." No number from
  an empty page text. One score request per page and resume (cached in the panel).
- A tab whose address the panel cannot read (no `tabs` permission, icon not
  clicked) shows the layout headed "Allow HireLoop on job sites" and sends nothing; the background tells the panel when the
  icon is clicked so it redraws.
- The preview applies the current fill state right after it draws. While a
  fill state is held, the panel asks the page (`fillState`) every 3 seconds and
  clears it if the frame is gone or idle. After `fillTab` returns, it redraws
  once so a fill that never started gives back an enabled button.
- The Auto Apply row also shows while `https://*/*` is held with no web app
  address, so it can be unticked.
- The test harness runs a local http server, so unticking on an https server
  is not tested; the test shows the shared localhost pattern is kept.

## Cancel

- After 5 seconds of a fill the action row shows **Cancel** beside the grey
  button (same row, same top edge, 48px, quiet). It sends `stopFill` with
  `chrome.tabs.sendMessage` to every frame of the tab; `review.js` accepts it
  only from `popup.html` of this extension, so a page cannot.
- `main.js` keeps one stop flag per run (`ns.control`, shared by every load of the
  script: the panel's Fill injects `main.js` again, and a flag inside one load
  was lost, so Fill did nothing after a Cancel). `fillAll` checks it
  before each field, `fillPage` before each pass and `refillLost`,
  `fillWorkday` before each section, panel, prompt, date and field. Fields
  not reached are listed (required ones as "Not filled: you stopped it").
  The account step and Workday fill are skipped when it is set. A stopped run
  never overwrites a newer run's review, and a new Fill may start while the
  stopped one is still in a long wait.
- A queue tab that was stopped reports at least one thing left, never ready.
- The panel shows "Stopping…" until the page says it stopped (`fillBusy`
  false), or 3 seconds (a lost frame).

## Left

- Cancel in the middle of a real form, and unticking Auto Apply on an https
  server, are not tested in a browser.
- Open the panel on a page with no job: it shows the same screen with the page title.

## Button under the counts, saved-job score, job-site access

- The action row (Fill / Filling… / Stopping… / Cancel and the never-submits line) is under the counts and bar; the footer and its sticky CSS are gone.
- A saved job the score route scored from text only (a tracked posting no longer listed) came back with no `job_posting_id`, so the panel said both "matches a saved job" and "Fill to see". The panel now trusts the match from `/autofill/resumes` and shows the score, or "This saved job has no description to score."
- The preview title uses the saved job's title (from the score answer) when matched, else `previewJob` (job.js): the address's title, never a form step name such as Create Account. `guessJob` is unchanged, so tracking is unchanged. The server returns no company for a matched posting, so none is shown.
- Pressing Fill on a tab the panel cannot read asks for `https://*/*` in the click (optional in the manifest), then fills the tab that was pressed. It is the same permission as the Settings row, now "Work on every job site"; `autoApplyAllowed` runs after a grant. With access, a page that is not a job or hiring page (`systemOf` or the service worker's `isHiringHost`) sends nothing and says "Open a job to fill it."
