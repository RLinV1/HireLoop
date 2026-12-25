## Why

A self-hoster loads the extension unpacked from their clone. After `git pull`,
Chrome keeps the old service worker, with its old list of content scripts,
while `chrome.scripting.executeScript` reads the new files from disk. A file
the old list does not name is never injected, and a Fill then fails on a
consent box with "Something went wrong filling this one".

## What Changes

- The service worker fingerprints its own files when the extension is
  installed or reloaded, and compares them with the disk before injecting.
- When they differ, nothing is injected. The panel says HireLoop was updated
  and offers **Restart HireLoop**.
- When nothing would be lost, the worker restarts itself after a page load.

## Capabilities

### New Capabilities

### Modified Capabilities

- `extension-autofill`: an unpacked install restarts when its files changed.

## Impact

`extension/src/background.js`, `queue.js`, `popup/`, `web/bridge.js`. No
server change. A Chrome Web Store install is not affected.
