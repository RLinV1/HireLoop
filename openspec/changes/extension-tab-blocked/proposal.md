## Why

With HireLoop set to open on top of the page, a click on the toolbar icon on a page Chrome protects opens HireLoop in a tab. That tab said "is blocked" (`ERR_BLOCKED_BY_CLIENT`). Raymond hit it on 2026-12-18.

`popup.html` is web-accessible with `use_dynamic_url`, so `chrome.runtime.getURL` returns its changing address. Chrome refuses that address as a tab.

## What Changes

- The worker opens the tab with the plain path, which Chrome resolves to the fixed address.
- The browser run clicks the real toolbar icon on a protected page and checks that the tab shows HireLoop.

## Impact

`extension/src/background.js`, its tests, `extension/README.md`. The spec already says HireLoop opens in its own tab there, so no spec changes.
