# 2026-12-12: Scraper partial reads and merged postings

## What changed

- `providers/systems/successfactors.py`: a read that reaches an empty page is
  whole only within about 1 in 500 of the count (at least 1), as on Oracle.
  No rows under a count above 0, a read further short, or a short read whose
  pages overlapped is `Incomplete`.
- `providers/systems/eightfold.py`: a 404 or a malformed `data` on a later page
  is `Incomplete`, not `BoardNotFound`. The apply URL gets `domain=` only when
  the `positionUrl` lacks it, after `&` when it already has a query.
- `providers/systems/smartrecruiters.py`: a later page's 404 is `Incomplete`.
  The first page's `totalFound` is the count for the whole read, and any
  shortfall, 0 postings included, is `Incomplete`.
- `polite.py`: `_Rules` (a `RobotFileParser`) reads `Crawl-delay` as seconds,
  fractions kept, from the group that names our agent (exact name, else part
  of the product token, else `*`), and falls back to urllib's parser.
- `providers/systems/jazzhr.py`: the location window ends at the next
  posting's link.
- `shortlist.pick`: postings with no apply URL are left out.
- Tests for each in `scraper/tests/`; `scraper/CLAUDE.md` and
  `scraper/docs/providers.md` updated. OpenSpec change
  `fix-scraper-partial-reads`, archived, `skip_specs` (no spec covers board
  reading).

## Decisions and why

- Each bug was confirmed with a failing test before the fix. None was dropped.
- SuccessFactors keeps one rule the old check had: a short read whose pages
  overlapped is `Incomplete`, even within the allowance, because the overlap
  means a posting was pushed past a page and skipped.
- Eightfold's first page keeps its old answers: a malformed `data` there is
  still `BoardNotFound`, and a non-dict answer still fails the read.
- `pick` drops URL-less postings rather than grouping on `apply_url or key`.
  The feed's `id` is the apply URL and the backend import upserts on it ("one
  row per apply_url, the first wins"), so separate roles with `""` would merge
  again on import. A posting with no link also has nowhere to apply.
- The crawl-delay parser mirrors urllib's grouping (User-agent lines, then
  rules; blank lines ignored) so `allows` and `pace` read the same group.
  A delay that is not a finite, non-negative number counts as none.

## What is left

- No live run: these were checked against recorded fixtures only (no network
  to job boards from this session).
- Stored Eightfold postings get a new apply URL on their next read. The store
  keys on board and id, so `first_seen_at` carries over and the posting is not
  "new today". The feed and the import key on the URL, so the import adds the
  new link as a new row and closes the old one at once with `closed_reason`
  `unknown` (it is in neither the feed nor `closings.json`). Expected once.
- The backend worker (`backend/app/scraper/worker.py`) also dedupes listings by
  `apply_url`; it was not changed here.

## How to pick up

`cd scraper && uvx pytest -q -p no:cacheprovider` and `uvx ruff check .`.
After the next live run, compare `metrics.json`'s Eightfold and SuccessFactors
outcomes with the run before: more `Incomplete` reads on SuccessFactors means a
site serves fewer rows than it counts.
