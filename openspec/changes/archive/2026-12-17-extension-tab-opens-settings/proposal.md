## Why

Opening the extension's own page (popup.html) in a browser tab shows the review view ("Open a job to fill it.", zero counts, a Fill button). There is no job page beside it, so the view is useless there. The page should open on Settings.

## What Changes

- When popup.html is a browser tab and also the active tab of its window (`chrome.tabs.getCurrent()` matches the active tab), no job tab is beside it, so it opens on Settings, on each activation and after sign-out.
- In Chrome's side panel (no current tab) the review view with Fill stays the default.
- The Settings / Back to review button works in both. A signed-out user still sees the connect or sign-in form first.

## Impact

- `extension/src/popup/sidebar.js`, `extension/test/sidebar.test.js`, `extension/README.md`.
