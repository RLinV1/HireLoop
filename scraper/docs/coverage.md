# Coverage notes: ideas not built

What the scraper misses, and the designs that would reduce it. Nothing here is
built unless it says so. Reached from `../CLAUDE.md`. Measurements are in
`metrics.json` after each run.

## What is built

The board report by source and by cause, `--resolve`, Lever's EU boards, the
two-read closing rule, a second read first for a board with a miss, and the
measures in `metrics.json` (`widening`, `newest_first`, `boards_missed_once`,
`unread`).

Checked and not built (2026-12-22):

- **UKG** (`recruiting.ultipro.com`, `recruiting2.ultipro.com`; 45 open postings
  on Simplify's list): no reader. Its list is
  `.../JobBoard/{id}/JobBoardView/LoadSearchResults`, which robots.txt disallows
  (`Disallow: */JobBoardView`, longer than `Allow: */JobBoard/`), and
  `polite.Robots` refuses the whole host anyway (next section). The list was
  not requested.
- **Eightfold**: the reader exists and each tenant's robots.txt has
  `Allow: /api/pcsx`, but after `Disallow: /`. `polite.Robots` takes the first
  rule that matches, so every Eightfold board is skipped with reason
  "robots.txt". No board is in `boards.csv`.
- **JazzHR and Jobvite** had readers and no board only because nobody had run a
  curated-list import for them. 74 and 27 boards are now in `boards.csv`.
  Wyetech is on both JazzHR and Lever; the Lever board is retired
  (`discovery-review.json`), since the lists' open links are JazzHR's.
- **Pinpoint** also has a reader and no board; not checked.

## How robots.txt is matched

`polite.Robots` uses the standard library's parser, which differs from RFC 9309:
the first matching rule wins, not the longest, and `*` in a path is read as a
plain character (checked on Python 3.12 and 3.14). So an `Allow` after
`Disallow: /` does nothing, and a wildcard `Disallow` is not honoured. Both are
open.

## Where postings are missed

By cause, as `build_boards.py` prints them:

- **An employer's own site** (ByteDance, Tesla, Amazon, Apple, Meta; TikTok has
  its own reader):
  needs a reader per employer, where robots.txt allows.
- **Short links** (one curated list wraps every link in a shortener): `--resolve`.
- **iCIMS or Greenhouse behind a company's own address** (`?icims=1`, `?gh_jid=`):
  `--resolve`.
- **SmartRecruiters**: robots.txt disallows bots.
- **Smaller systems** (Avature, Taleo, Paylocity): new readers, largest first,
  each after reading its robots.txt.

Past seasons are already read, and more curated lists overlap heavily and add
little. Lists that link to an aggregator, never the employer, cannot seed
`boards.csv` but work as an independent check on coverage.

## Rules that keep it safe

- **A board is proved before it is kept, never guessed.** A board under the wrong
  name puts another company's name on real cards.
- **Only complete reads remove a posting, and two in a row.**
- **No model call during a scrape.** Rules are free, tested and never stop on a
  quota.
- Name the measure a step is decided by before building it.

## Ideas, in order

1. **Workday arrival scan.** Read page one of every board each run, and read whole
   the boards with the most shown roles. It is safe only if Workday lists name
   their newest postings first; `newest_first` in `metrics.json` measures that.
   It needs three rules: a posting first seen after its board's last complete read
   is listed; complete reads go first to boards with the most roles; and a
   self-check sends a board back to complete reads if a scan misses a posting.
   Add a periodic full sweep so closings clear within a day.
2. **New readers** by the cause table, each after its robots.txt check.
3. **A hot tier:** read the boards of companies with several new early-career
   postings in the last two weeks more often. Reading everything every few minutes
   was rejected: it multiplies requests many times over for postings that appear
   about once a week per company.
4. **Wider shortlist steps**, chosen by `widening` in `metrics.json`: levels such
   as "Software Engineer I" by the years the description asks.
5. **Entry-level H-1B filing history** as its own fact.
