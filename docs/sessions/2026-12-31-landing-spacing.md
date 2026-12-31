# 2026-12-31: landing page spacing, and why it has no three.js

## What changed

- A larger hiring systems row, gray review cards with a border, a shorter self-hosting section and a leaning browser window (`(landing)/lean.tsx`).

## Tried and dropped

A three.js ring, server and closing rings (Raymond's ask). They ran at 6 to 7ms a frame in Chrome and worked in Firefox. Playwright's WebKit 18.5 on Windows crashed the page. Removing `transform-style: preserve-3d` beside the canvas fixed desktop and phone sizes, but it still crashed at tablet size. Raymond's call: go back to the flat ring if it fails.

## Left

- Not tried in Safari itself. The crash may be only in WebKit's Windows build, so a second try at 3D starts with a real iPhone or iPad.
