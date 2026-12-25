# Unpacked extension restarts after its files change

## What changed
- The service worker fingerprints its own files (SHA-256) on install and
  reload, and compares them with the disk before it injects content scripts.
- When they differ, Fill injects nothing and the panel offers **Restart
  HireLoop**. A queue tab shows "needs you" with the same reason and stays in
  the queue.
- When nothing would be lost, the worker restarts itself after a page load.

## Decisions and why
- Cause: after `git pull`, the old worker injected its old file list with the
  new files from disk, so a new dependency was missing.
- `chrome.runtime.reload()` clears session storage, so the queue, pending
  submits and resume picks are carried across in local storage.
- A Chrome update does not save a new fingerprint: the worker may still be the
  old one.
- Chrome gives a reloaded extension a fresh content script world, so open tabs
  need no guard before a second injection.
- `src/web/bridge.js` stays quiet once orphaned, so it cannot answer the web
  app before the new bridge does.
- A file the update removed counts as a change.
- After the restart every open queue tab is filled again, since its old page
  scripts can no longer reach HireLoop. A tab whose Submit was pressed is left
  alone, so nothing is sent twice, and Submit for Me leaves a refilled tab to the
  person, who may have been typing there.

## Left to do
- The first update that brings this needs one manual reload.

## Pick up
`extension/src/background.js` (`stale`, `restart`, `idle`), tests at the end of
`extension/test/security.test.js`.
