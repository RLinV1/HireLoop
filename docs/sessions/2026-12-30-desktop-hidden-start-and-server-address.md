# 2026-12-30: desktop login start and pasted addresses

What changed: a `--hidden` login start shows the window when no server is saved (no tray icon exists then); the connect form tries a pasted page address at its origin too (`addressCandidates` in `src/core/server-address.ts`); stale "Mac and Windows" words and the "no GitHub Release" open item are corrected.

Decisions: the audit suggested `plugins: true` for PDFs in the website view. Checked under xvfb with Electron 45: a PDF in an iframe opens Chromium's built-in viewer with plugins off, so nothing was changed. A site served under a path keeps its path, so the typed address is tried first.

Left: try Open at Login after Change Server on a real Windows PC.
