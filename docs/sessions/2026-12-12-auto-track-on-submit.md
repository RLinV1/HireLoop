# 2026-12-12: Auto-track applications when the user submits

Raymond asked that a submitted application land on the tracker by itself.
Before this, the panel's "Track this application" added a job by hand, as
saved only.

## What changed
- **`extension/src/content/submitted.js`** (new, injected before
  `panel.js`; the service worker also loads it with `importScripts`):
  confirmation words ("thank you for applying", "application submitted",
  "we received your application"...) and confirmation addresses per hiring
  system (Greenhouse `/confirmation`, Lever `/thanks`, Ashby, Workday,
  SmartRecruiters); `postingUrl` cuts form-step paths back to the posting;
  `watch` arms on a *trusted* click on a submit control (`fill.isSubmitControl`)
  or a trusted form submit, then watches the page for 90 s.
- **`main.js`** starts the watcher once per frame on each fill and sends
  `submitAttempt` (job at the press) and `submitConfirmed`.
- **`background.js`**: a pending note per tab in session storage (10 min);
  after a full-page submit, `chrome.tabs.onUpdated` (status complete) reads
  each frame's text with `executeScript` and checks it; also checks 5 s and
  15 s after the press for forms in frames. `confirmSubmit` tracks once per
  link (`trackedLinks`), calls `POST /jobs/added-by-link` (`track_only`)
  then `POST /jobs/{id}/applied`, and sets a ✓ or `!` badge on the tab.
- **Popup**: "Track applications when I submit", on by default
  (`autoTrack` in `chrome.storage.local`; only `false` turns it off).
- Panel note now says the manual button is the fallback.
- Tests: `test/submitted.test.js`; the service worker sandbox moved from
  `cover-letter.test.js` to `test/helpers.js` (`worker()`), now with
  `tabs` and `action` stubs. `test/browser/run.mjs` has three new checks
  (same-page thank-you, full-page confirmation, turned off), all passing in
  Chromium; `npm test` 102/102.

## Decisions
- **Confirmation, not the click, marks Applied.** A click on Submit alone
  would track failed submits (missing fields, CAPTCHA). Words already on the
  page before the press don't count.
- **No new permission.** Only tabs the user filled are watched (activeTab);
  `tabs.onUpdated` and the badge need no permission. Cost: a submit that
  lands on another origin can't be read, and the manual button covers it.
- **No backend change.** `added-by-link` with `track_only` plus `/applied`
  already dedupe by link and keep the first applied date.

## Left
- Not checked on live hiring systems. On Raymond's machine, submit one real
  application he chooses (never by the extension) and confirm it shows as
  Applied; add any thank-you wording that's missed to `PHRASES`.
- The test browser grants host permissions at install, so the activeTab
  path across a same-origin page load is untested. I believe Chrome keeps
  activeTab on a same-origin load but couldn't confirm it from here; check
  on a real Greenhouse or Lever submit (if it doesn't, only in-page
  thank-yous are tracked and the manual button covers the rest).
- Workday's last step is in-page; the thank-you text there is from public
  knowledge, not a live run.

## Pick up
`cd extension && npm test` and
`CHROME_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run test:browser`.
