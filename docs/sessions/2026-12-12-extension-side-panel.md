# 2026-12-12: The extension moves into Chrome's side panel

Raymond asked for the sidebar to feel built into the browser instead of a
popup, and for a polish pass on how it looks.

## What changed
- **Started from a Codex agent's uncommitted work** on Raymond's PC (branch
  `fix/extension-sidebar`, never pushed). It had already moved the review
  into `chrome.sidePanel`. This change brings that work in, finishes the
  docs and spec, and adds the design pass. His local branch can be deleted
  once this merges.
- **Manifest**: `side_panel.default_path` is `src/popup/popup.html`,
  `sidePanel` permission added, `default_popup` gone. `chrome.action.onClicked`
  opens the side panel; Alt+Shift+F opens it and injects.
- **`src/content/review.js`** (replaces `panel.js` in the injected files):
  keeps the page's rows and fill hooks, sends the side panel display data
  plus row numbers (`reviewReady`), and runs `reviewAction` requests only
  from the side panel page. A port per review ends it when the side panel
  closes or the page goes away.
- **`src/popup/sidebar.js`**: one review container per tab and frame, shown
  for the active tab; draws `panel.js` into the side panel.
- **Design**: review heading (eyebrow, job title, company), tinted count
  chips that jump to their section, gradient progress bar, one chevron style
  on both the home and the review, quiet top row (Chrome's header already
  names HireLoop), hero card for Fill this page, account card at the bottom.

## Decisions
- Chrome's native side panel, not a card injected into the page: the page
  gets the room, the job site's CSS can't touch it, and it stays open across
  tabs.
- Kept the folder name `src/popup/` to keep the diff small; it is the side
  panel page now.
- Chrome grants no `activeTab` to clicks inside the side panel, so the
  toolbar icon or the shortcut stays the way to give a tab access (README
  Limits).

## Checks
- `npm test` (113 pass), `npm run test:browser` under `xvfb-run` (19 pass,
  including a real `chrome.sidePanel.open` check).
- Screenshots of the docked side panel from a headful Chromium under Xvfb.

## Left
- Dark mode for the side panel (it is light only).
- The store screenshots (`store/make-assets.mjs`) still show the old popup
  and floating card; regenerate them before the next store upload.
