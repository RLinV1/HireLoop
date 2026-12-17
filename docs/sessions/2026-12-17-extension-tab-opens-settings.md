# 2026-12-17: Extension page opened as a tab starts on Settings

Branch `feat/extension-tab-opens-settings`.

## What changed

- `sidebar.js` calls `chrome.tabs.getCurrent()`. It returns a tab when popup.html is its own browser tab and nothing in the side panel. In a tab, the Settings view is the default (also after a tab switch or sign-out). The side panel keeps the review view.
- Signed-out users still get the connect or sign-in form first (those sections sit outside the review and Settings views).

## Tests

New test in `extension/test/sidebar.test.js`; its fake `chrome.tabs` gained `getCurrent`. `test:browser` skipped: port 18765 was in use.

## Pick up

Nothing open.
