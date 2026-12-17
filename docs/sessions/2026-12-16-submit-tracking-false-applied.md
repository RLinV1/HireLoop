# 2026-12-16: a failed Submit no longer tracks as Applied

Found in the 2026-12-16 audit. Branch `fix/submit-tracking-false-applied`.

## What changed

- The service worker's re-read of a tab after the applicant's Submit
  (`checkTab` in `extension/src/background.js`, at 5 s, 15 s and each page
  load) used to call `isConfirmation` with no "before" text, in every frame.
  Help text like "once you've successfully submitted your application", or an
  ad frame saying "successfully applied", tracked a Submit that failed
  validation as Applied (and finished an Auto Apply job as submitted).
- Now the press carries how often the page already said it
  (`watch` → `onAttempt({count})` → `submitAttempt.said`), and the worker keeps
  `{url, count, top}` with the pending note. `submitted.frameConfirms` decides
  per frame: a confirmation address always counts; words count on the pressed
  page only when there are more of them than at the press, on a new page of
  the same site, or on the tab itself once it moved. Other sites' frames never
  count by their words.
- The in-page watcher compares counts too, so a thank-you that appears below
  existing help text now counts.

## Decisions

- A miss (the job stays In Progress until the user marks it) is better than a
  false Applied, which takes the job out of the Auto Apply queue and emails a
  "submitted" notice. So unknown frames lean to not counting.

## Left

- Not checked on live hiring systems; fixtures and the vm worker only.
- The test harness's `chrome.scripting` can now be stood in
  (`chromeExtra.scripting` in `test/helpers.js`).
