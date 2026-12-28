## Why

When Chrome reloads or updates the extension, a HireLoop panel already drawn on top of a page stays there with nothing behind it. Pressing its close or fold button did nothing and logged "Extension context invalidated".

## What Changes

- The panel on the page checks once a second that its extension is still there, and leaves the page when it is not.
- A press in the second before that never throws.

## Impact

- `extension/src/content/page-panel.js`, `extension/src/popup/popup.js`
- Spec: `extension-autofill`
