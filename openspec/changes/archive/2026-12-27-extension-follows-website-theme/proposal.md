## Why

The extension's panel was dark only when the computer was. A person who picked Dark on the HireLoop website on a light computer got a white panel beside a dark site, and the other way round. Raymond asked to fix the extension's dark mode (2026-12-27).

## What Changes

- The panel draws in the Appearance picked on the website the extension is connected to, and changes with it at once. System, or no pick, follows the computer.
- In dark, the review's status dots use the brighter dark-theme colors.

## Impact

- `extension/src/popup/theme.js` (new), `popup.css`, `popup.html`, `extension/src/content/panel.js`, `extension/src/web/bridge.js`, `extension/src/background.js`
- Only the word system, light or dark crosses from the website, and it stays in the browser.
