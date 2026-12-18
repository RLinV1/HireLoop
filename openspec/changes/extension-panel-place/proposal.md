## Why

The extension opens only in Chrome's side panel, which narrows the page. Some users want it on top of the page instead, in the same place, folded to a small icon when they don't need it. Raymond asked for this on 2026-12-18, as an approved exception to "the review is never drawn over the page".

## What Changes

- Settings gets **Where HireLoop opens**: in Chrome's side panel (still the default) or on top of the page.
- On top of the page, the same panel covers the page's right edge, top to bottom. A fold button shrinks it to a small HireLoop icon on that edge; a press on the icon opens it again. Folding keeps the review.
- The toolbar icon opens and folds it. The shortcut opens it and fills. It comes back after the tab loads another page the extension may read.
- With **Work on every job site** on, the icon also shows by itself on hiring systems' pages.
- Where Chrome lets no extension draw (its own pages, the Web Store), the toolbar icon opens HireLoop in a tab.
- The manifest exposes one file to pages, the panel itself, under an address that changes each session. The service worker refuses a framed panel in any tab where HireLoop did not put it.

## Impact

`extension/manifest.json`, `src/background.js`, `src/content/page-panel.js` (new), `src/content/review.js`, `src/popup/*`, their tests, `extension/README.md`, `extension/store/LISTING.md`, the root `CLAUDE.md`. No new permission.
