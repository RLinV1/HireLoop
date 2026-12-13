## Why

The web app's Auto Apply page asks "the extension" to open the queue, but it was written for WorkIt's extension (a fixed extension id and messages HireLoop's extension never had). With HireLoop's own extension, Start answered "not installed", no queued job was ever opened or filled, the server never heard a fill's state or a submit, and so none of the Gmail notices for queue jobs (needs input, submitted, failed) could fire.

## What Changes

- The extension runs Auto Apply's queue (`extension/src/queue.js`): Start opens up to five queued jobs in background tabs, fills each, tells the server Ready or Needs you, marks jobs with no address or a page that won't load as failed, and records the applicant's own submit as submitted. It never presses Submit.
- The web app reaches the extension through a small bridge script on the web app's own address (`extension/src/web/bridge.js`), answered only for that origin, in place of WorkIt's extension id (`frontend/src/lib/autofill-extension.ts`).
- The side panel gains an Auto Apply section that asks, in a click, for permission to fill the job sites the queue opens.
- A submit tracked outside the queue asks the server for a Submitted email.
- A Chromium end-to-end test (`npm run test:queue`) and a CI workflow that runs it with the existing browser test.

Out of scope: onboarding's practice batch and Settings' Workday sign-up (answered with an error, as before in effect); a resume picked for one job on Up Next (`POST .../resume`); a resume tailored to the posting still attaches by the posting's address, as before.

Pull request: `feat(extension): run Auto Apply's queue and notices from HireLoop's extension`.

## Impact

- `extension/src/queue.js`, `extension/src/web/bridge.js`, `extension/src/background.js`, `extension/src/content/main.js`, `extension/src/popup/*`, `extension/test/*`, `extension/scripts/lint.mjs`.
- `frontend/src/lib/autofill-extension.ts`.
- `.github/workflows/extension-browser.yml`, `extension/README.md`, `extension/store/LISTING.md`, `docs/gmail-notifications.md`.
