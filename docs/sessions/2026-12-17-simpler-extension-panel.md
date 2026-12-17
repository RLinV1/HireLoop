# 2026-12-17: simpler extension side panel

Branch `feat/simpler-extension-panel`. OpenSpec change `simpler-extension-panel`.

## What changed

- One main screen: the review layout, also before a fill (job, counts at 0,
  Resume and ATS score, one big **Fill** button). Drawn in the side panel
  from the tab's address and title only; opening it never fills or touches
  the page. Resume and score use the existing `resumes`, `chooseResume` and
  `atsScore` messages (no page text before a fill, so the score uses the
  saved posting or the title).
- The one button is pinned at the bottom, 48px tall. While a fill runs it is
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

## Left

- `main.js` lines 438-439 still build the long intro ("Your name and contact
  details come from X. Workday: after you press Save and Continue ..."). Suggested:
  `Details from ${filename}.` and `Workday fills each next step after you press Save and Continue.`
- Open the panel on a page with no job: it shows the same screen with the page title.
