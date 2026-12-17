# 2026-12-17: Extension page opened as a tab starts on Settings

Branch `feat/extension-tab-opens-settings`.

## What changed

- `sidebar.js` calls `chrome.tabs.getCurrent()` (a tab when popup.html is its own tab, nothing in the side panel). Settings is the default only while that tab is the active tab of its window, checked on every activation and after sign-out. A harness tab that drives another active job tab, and the side panel, keep the review.
- Signed-out users still get the connect or sign-in form first (those sections sit outside the review and Settings views).

## Tests

New test in `extension/test/sidebar.test.js`; its fake `chrome.tabs` gained `getCurrent`. `test:browser` skipped: port 18765 was in use.

## Pick up

Nothing open.

## Follow-up

The first version started on Settings for any tab, which broke `test:browser` and `test:queue` (they use a tab as the panel). Now the rule needs the page to be the active tab, and `queue.mjs` clicks Settings only when it reads "Settings". `test:browser` and `test:queue` were not run by the agent (port 18765 busy); the coordinator runs them.
