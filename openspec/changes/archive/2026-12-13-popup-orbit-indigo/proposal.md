## Why

The Orbit revamp (PR #119) gave the extension's in-page panel and badge the new indigo, and at Raymond's ask kept the popup's original colours. On 2026-12-13 he asked to keep the indigo on the panel and to make the popup indigo too, so the whole extension matches.

## What Changes

- The popup takes the Orbit look the revamp first built: the new indigo (`#4b3df5`), the Orbit tile and name in its header, white cards on a pale well, mint checkboxes for what HireLoop finished.
- Its main buttons are the new indigo, as in the in-page panel (`panel.js`), not the website's ink.
- No change to the popup's markup, scripts, fill or apply logic.

## Impact

- `extension/src/popup/popup.css`.
