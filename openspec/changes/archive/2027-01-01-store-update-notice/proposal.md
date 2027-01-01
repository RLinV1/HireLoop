## Why
The panel's update notice showed only on a copy loaded from a folder. Someone who installs from the Chrome Web Store never heard of an update.

## What Changes
- When Chrome has a store update waiting, the panel says so, with Update Now, even if it is already open.
- After any update the panel says once which version is now running.

## Impact
`extension/src/background.js` and `extension/src/popup/popup.js`. No new request and no new permission: Chrome tells the extension.
