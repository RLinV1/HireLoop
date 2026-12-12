## 1. Measure

- [x] 1.1 Run the full stack in production mode and time every seeker page: hard loads, menu navigation, API calls, with the CPU slowed 4x
- [x] 1.2 Find the slow step on the Jobs page (browser render of 50 cards after the list arrived)

## 2. Build

- [x] 2.1 Draw the first 8 cards first on a client arrival, the rest in a transition
- [x] 2.2 Keep hydration, snapshot and Back-with-kept-pages paths drawing the whole list at once
- [x] 2.3 Hide Load More until the whole page is drawn

## 3. Check

- [x] 3.1 A/B on the same stack: median time to show the Jobs page from Home, 958 ms before, 536 ms after (5 runs each, CPU 4x)
- [x] 3.2 Hard load still shows 50 cards; menu arrival settles at 50; Load More adds 50; Back restores 100 cards and the scroll position
- [x] 3.3 Try `content-visibility: auto` on the cards and drop it: layout fell from ~400 to ~170 ms but script time rose and the page showed no sooner
- [x] 3.4 Typecheck, lint, format, unit tests
