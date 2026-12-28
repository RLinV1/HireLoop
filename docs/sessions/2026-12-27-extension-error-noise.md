# Extension errors after a reload, and the panel's menus

- "Extension context invalidated": reproduced in real Chromium by reloading the extension under an open panel and pressing a setting. A leftover panel now only says to reload the page, and page scripts check that the extension is still there.
- "Moved into back/forward cache": the two port listeners (`sidebar.js`, `review.js`) now read `chrome.runtime.lastError`.
- `popup.css` styles every drop-down menu in the panel with `appearance: base-select` (Chrome 135 and newer).

**Left:** tabs opened before the update keep the old scripts until they are reloaded, and Chrome keeps old entries on its error page until Clear All. The Appearance menu itself is on `feat/extension-settings-and-answers`.
