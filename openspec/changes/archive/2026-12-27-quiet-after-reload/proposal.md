# No errors after the extension reloads, and menus that match the panel

## Why

Chrome's error page filled with "Extension context invalidated" and "moved into back/forward cache". A panel left on a page after a reload still answered presses, and two listeners never read why Chrome closed their port. A drop-down menu in the panel also showed the browser's own plain list.

## What Changes

- A press in a leftover panel does nothing but say to reload the page.
- Scripts on pages stop calling an extension that is gone.
- Both port listeners read Chrome's reason, which keeps it out of the error page.
- A drop-down menu in the panel is drawn in the panel's own style, light and dark. A Chrome older than 135 shows its own list under a styled box.

## Impact

- `extension/src/popup/popup.js`, `popup.css`, `sidebar.js`, `extension/src/content/review.js`
