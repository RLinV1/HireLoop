# 2026-12-12: faster page loading (Jobs page)

Raymond asked for loading optimizations. This session measured first, then
changed only what the numbers pointed at.

## How it was measured

Full Compose stack in the cloud sandbox, production build, 5,765 postings, a
test account with a small experience bank. Playwright scripts (not committed)
timed hard loads (TTFB, first paint, network idle), menu navigations (click to
the new page showing), and the API's own answers. Menu navigations ran with
Chrome's CPU slowed 4x, to stand in for a modest laptop.

## What the numbers said

- The API is fast: `/jobs` 35-90 ms, Best Match 100 ms cold and 15 ms kept,
  Home's matches 160 ms cold, everything else under 40 ms.
- Hard loads are fast: first paint 70-145 ms (warm cache), 160-260 ms cold.
  Each seeker page ships ~330-420 KB of JS (gzip), mostly React, Next and
  Base UI.
- Menu navigation, CPU 4x: most pages show in 350-480 ms. The Jobs page took
  ~960 ms: its data had arrived in ~310 ms, and the rest was the browser
  drawing all 50 cards (~600 ms of script plus a ~400 ms forced layout).

## What changed

- `frontend/src/app/(seeker)/jobs/feed-list.tsx`: on a client arrival the
  feed draws its first 8 cards, then the rest in a React transition. Hidden
  Load More until the whole page is drawn. Hydration, a snapshot and Back with
  kept pages still draw everything at once. A/B, same stack, 5 runs each:
  median 958 ms to 536 ms to show the Jobs page from Home. `/search` shares
  the list, so it gets the same.
- Checked: hard load 50 cards; menu arrival settles at 50; Load More to 100;
  open job 26 and Back: 100 cards, scroll position kept; no console errors.

## Tried and dropped

- `content-visibility: auto` on the cards (with `overflow-clip-margin` so the
  hover shadow is not cut): layout went from ~400 to ~170 ms, but script time
  rose about as much and the page showed no sooner. Reverted.
- Lazy-loading Scout's panel: ~32 KB of the ~1.1 MB of JS a page parses, and
  page takeovers (resume editor, Experiences) need its slot in the DOM when
  they mount. Not worth the risk for ~3%.

## Left

- Home from Jobs takes ~780 ms on a CPU slowed 4x; Home's own render is the
  next thing to look at.
- Raymond's own machine was not measured. If it still feels slow there, check
  whether it runs `npm run dev` (Turbopack compiles each route on its first
  visit, which is seconds, not a production issue) or the Docker stack.

## Pick up

Branch `perf/faster-jobs-page`, OpenSpec change `faster-jobs-page` (archived
in the same PR).
