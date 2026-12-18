# 2026-12-18: The extension can open on top of the page

Branch `feat/extension-panel-place`. OpenSpec change `extension-panel-place`.

## What changed

- Settings > **Where HireLoop opens**: Chrome's side panel (default) or on top of the page, like Simplify's panel, which Raymond sent as the example.
- On the page, the same `popup.html` runs in an iframe over the right edge (`src/content/page-panel.js`) and folds to a small HireLoop icon.

## Decisions

- The icon belongs to the on-page choice only. It shows after one toolbar click on a page, and by itself on hiring systems' pages when **Work on every job site** is on. An icon on every website would need an always-on content script, which this extension avoids.
- The manifest now exposes one file to pages. It has a changing address, and the worker refuses a framed panel where HireLoop did not put it. The test that banned any exposed file now allows exactly this one.

## Learned the hard way

- `await` before `chrome.sidePanel.open` loses the user's click. The worker opens first and reads the setting only when that fails.
- With `use_dynamic_url`, `chrome.runtime.getURL` in a content script returns the changing address, so `review.js` ignored the panel until it compared with the fixed one. Only the real-browser run showed it.
- Chromium's `Extensions.triggerAction` (with `--enable-unsafe-extension-debugging`) presses the real toolbar icon in a test.

## Pick up

Not tried on a live hiring system yet. A page's own modal dialog can cover the panel.

## Follow-up: the tab was blocked

Branch `fix/extension-tab-blocked`. On a page Chrome protects, the toolbar icon opened a tab that said "is blocked". The worker built its address with `chrome.runtime.getURL`, which returns the changing address there too, and Chrome refuses that as a tab. It now uses the plain path. The unit test's fake `getURL` returned the fixed address, so only a real toolbar click on `chrome://version` shows this.
