# 2026-12-13: Auto Apply's queue in HireLoop's extension

## What changed

- The web app's Auto Apply client was written for WorkIt's extension (a fixed
  extension id, `chrome.runtime.sendMessage`). HireLoop's extension had none
  of its messages, so Start always answered "not installed", no queued job
  opened, and the server never got a fill state or a submit, which is what
  sends the queue's Gmail notices.
- `extension/src/queue.js` now runs the queue: up to five background tabs,
  fill states (`PUT .../fill`), failed and submitted finishes
  (`POST .../finish`), Tab Closed, Show and Remove.
- `extension/src/web/bridge.js` is the web app's channel: registered on the
  server's `web_url` only, answered by the service worker only for that exact
  origin. `frontend/src/lib/autofill-extension.ts` posts to it.
- The side panel asks for `https://*/*` in a click (Auto Apply section).
- A submit tracked outside the queue sends `gmail/notify` kind submitted.
- `npm run test:queue` (Chromium, `extension/test/browser/queue.mjs`) and
  `.github/workflows/extension-browser.yml`.

## Decisions

- A separate workflow file, so this doesn't collide with other work on
  `ci.yml`. It installs Playwright's Chromium in CI, because branded Chrome
  ignores `--load-extension`.
- The end-to-end test bundles the web app's real client with esbuild, so a
  protocol drift between the two sides fails the test.

## Left

- The queue doesn't call `POST .../resume` or `PUT .../questions`, so a
  resume picked for one job on Up Next isn't used; a resume tailored to the
  posting still attaches by the posting's address, as before.
- Onboarding's practice batch and Settings' Workday sign-up messages are not
  implemented; the web app shows an error for them.
- Only fixture pages are tested; a real hiring system and real Gmail sending
  need a person's browser and account.
