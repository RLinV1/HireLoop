# The on-page panel after an extension reload

- **Problem:** with HireLoop set to open on top of the page, reloading the extension left the old panel on the page. Its close and fold buttons threw "Extension context invalidated".
- **Fix:** `extension/src/content/page-panel.js` checks `chrome.runtime.id` once a second while the panel is on the page and removes the panel when it is gone. An open port would also tell it, but Chrome closes ports whenever the service worker sleeps.
- **Checked:** unit tests, and a real Chromium that reloaded the extension with the panel open.
- **Left:** nothing.
