## Why

Raymond asked for the app to load faster. Measured on the full Compose stack
(production build, 5,765 postings, CPU slowed 4x to stand in for a modest
laptop), most pages open in 350 to 480 ms from the menu, but the Jobs page
took about 960 ms. The list had arrived from the server in about 310 ms; the
rest was the browser drawing all 50 job cards before it could show the page.

## What Changes

- On a client arrival (opening the Jobs page or search results from the app),
  the feed draws its first 8 cards, about a screenful, and the other 42 in a
  React transition right after. The page shows as soon as the first cards are
  drawn. Measured median: 958 ms to 536 ms to show the Jobs page.
- Load More stays hidden until the whole page of cards is drawn, so it never
  flashes under the first screenful.
- Unchanged: a hard load (the server's HTML already holds every card), a
  return through Back (kept pages and the scroll position come back as
  before), and the snapshot the fallback draws.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the Jobs page shows the same cards in the same order. Only how soon it
shows changes, so this change sets `skip_specs: true`.

## Impact

- `frontend/src/app/(seeker)/jobs/feed-list.tsx` (shared by `/jobs` and
  `/search`).
- `frontend/CLAUDE.md`: the rule for long lists drawn in the browser.
- No API, schema or extension change.
