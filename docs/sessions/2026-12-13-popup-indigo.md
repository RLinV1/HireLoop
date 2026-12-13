# 2026-12-13: Extension popup in the Orbit indigo

Raymond kept the new indigo on the extension's in-page panel and badge, then asked: "Make popup indigo too".

## What changed

- `extension/src/popup/popup.css` is back to the Orbit look from the brand revamp (the revamp's last commit had restored the old popup at his earlier ask), with one change: the main buttons are the new indigo, matching the in-page panel's, where the revamp had made them ink.

## Checked

- Before and after screenshots of the popup at 380px (assets branch, `popup-indigo-pair.png`).
- Extension tests and lint, OpenSpec validate.
