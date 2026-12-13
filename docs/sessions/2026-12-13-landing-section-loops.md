# 2026-12-13: Landing section loops

Raymond asked whether everything on the landing page moves, then: "yea add them and make each piece interactive when users scroll down", and, of the preview, "not a full scroll through recording just like a thing that runs a loop".

## What changed

- `Scene` (`(landing)/scene.tsx`) plays a figure's CSS loop only while it is on screen and the tab is visible. Each section after the hero has one: the problem panels, the four stop plates, the extension's browser window, the quick start and fact marks, and two orbits behind get started.
- `ClosingCta` takes an optional `backdrop`; only the home page passes one.

## Decisions

- Loops, not one-time reveals, as Raymond asked. Each one starts at its first frame when the reader reaches it, so scrolling down sets them off one after another.
- Plain CSS keyframes, not a per-frame React clock like the hero's Loop: small pieces, no script per frame, paused off screen through one custom property (`--play`).
- Each piece keeps its finished state in its own classes, so reduced motion and the server's HTML show the finished figure.
- `at()` lives in `scene-at.ts`, since server components call it and `scene.tsx` is a client file.
- The quick start's visible lines are hidden from assistive technology with the scene; a screen-reader copy of the commands sits beside it.

## Checked

- Frames captured by setting every animation's time in Playwright, one loop each, turned into gifs (assets branch).
- The page with reduced motion shows every figure finished.
