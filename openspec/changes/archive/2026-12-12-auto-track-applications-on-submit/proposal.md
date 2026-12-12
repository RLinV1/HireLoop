## Why

The extension's panel could add a job to the applications tracker only by
hand ("Track this application"), and only as saved. People forgot to press
it, and then forgot to move the job to Applied after they submitted. The
tracker should follow what actually happened: when the user submits an
application, it is on the tracker as Applied.

## What Changes

- After a fill, the extension watches for the user's own press of Submit
  (a trusted click on a submit control, or a trusted form submit). It never
  presses Submit itself; `never-submit.test.js` still holds.
- When the page then says the application went in (thank-you or
  "application submitted" words that weren't there before the press, or a
  hiring system's confirmation address: Greenhouse `/confirmation`, Lever
  `/thanks`, and others), the service worker adds the job with
  `POST /jobs/added-by-link` (`track_only`) and marks it with
  `POST /jobs/{id}/applied`: company, title, posting link, today's date.
- A submit that loads a new page is read by the service worker on the tab's
  next load, from a pending note the content script left at the press (10
  minutes).
- One submit is tracked once (the page and the worker can both see it); the
  server keeps one application per posting link, so an existing one moves
  to Applied. Form-step addresses (Lever `/apply`, Ashby `/application`,
  Workday `/apply/...`) are cut back to the posting's link.
- On by default. The popup's "Track applications when I submit" turns it
  off (`autoTrack` in `chrome.storage.local`). The manual button stays as a
  fallback; the toolbar icon shows a check, or `!` with the reason.

## Impact

- Code: `extension/src/content/submitted.js` (new), `main.js`, `panel.js`,
  `src/background.js`, the popup.
- No new permission: `chrome.tabs.onUpdated` and the action badge need none.
- No backend change: both endpoints exist.
- Docs: `extension/README.md`, `PRIVACY.md`, `store/LISTING.md`.
