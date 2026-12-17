## Why

Opening the extension's own page (popup.html) in a browser tab shows the review view ("Open a job to fill it.", zero counts, a Fill button). There is no job page beside it, so the view is useless there. The page should open on Settings.

## What Changes

- When popup.html runs as a browser tab (`chrome.tabs.getCurrent()` returns a tab), it opens on Settings and returns to Settings after a tab switch or a sign-in.
- In Chrome's side panel (no current tab) the review view with Fill stays the default.
- The Settings / Back to review button works in both. A signed-out user still sees the connect or sign-in form first.

## Impact

- `extension/src/popup/sidebar.js`, `extension/test/sidebar.test.js`, `extension/README.md`.
