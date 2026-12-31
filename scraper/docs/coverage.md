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
  (`Disallow: */JobBoardView`, longer than `Allow: */JobBoard/`). The list was
  not requested.
- **Eightfold**: the reader exists and each tenant's robots.txt has
  `Allow: /api/pcsx` after `Disallow: /`. The longer rule wins, so
  `polite.Robots` allows the list. No board is in `boards.csv` yet.
- **JazzHR and Jobvite** had readers and no board only because nobody had run a
  curated-list import for them. 74 and 27 boards are now in `boards.csv`.
  Wyetech is on both JazzHR and Lever; the Lever board is retired
  (`discovery-review.json`), since the lists' open links are JazzHR's.
- **Pinpoint** has a reader, and two boards since 2026-12-31.

## Employers' own sitemaps

Checked on 2026-12-31 for employers with many Jobright jobs (the count is of the
last two weeks). Each one's robots.txt allows its sitemap.

| Employer | Jobright jobs | Answer |
|---|---|---|
| DISH TV, EchoStar, Boost Mobile | 35 | Built (DirectApply). 33 get the employer's link |
| Public Storage (`www.publicstoragejobs.com`) | 333 | Not read. The terms its careers site links forbid robots, spiders and scrapers. The sitemap has all it needs (489 jobs, title and place), so permission is the only thing missing |
| Domino's (`jobs.dominos.com`) | 206 | Not read. See below |
| Premium Retail (`premium.avature.net`) | 51 | Not read. The sitemap names no place |
| Rack Room (`careers-rackroomshoes.gr8people.com`) | 18 | Not read. The sitemap names no place |
| David's Bridal (`jobs.davidsbridal.com`) | 13 | Not read. The terms its careers site links forbid robots and data mining |

**Domino's.** Its careers site links no terms. Those on `dominos.com` allow
personal, noncommercial use, forbid copying without written permission, and hold
robots to a person's pace. The sitemap (9.4 MB, about 19,700 jobs) names no city,
and its search pages give a city with no state, so `surely_agree` finds no place
and would refuse every match. 167 of the 206 titles, which hold the store's number
and street, each name one posting. The date rule is not what stops them: `_can_be`
refuses only a posting put up after Jobright first had the job, so a `datePosted`
from 2021 passes.

First Student (`jobs.firststudentinc.com`, 1,002 jobs) and GoTu are on DirectApply
too. Neither is a board: Jobright had two First Student jobs and no GoTu job.

## How robots.txt is matched

`polite.Robots` matches as RFC 9309 says, with its own matcher: the standard
library's `urllib.robotparser` takes the first matching rule and reads `*` as a
plain character (checked on Python 3.12 and 3.14).

- Every group naming our product token (`hireloop-scraper`, any case) is merged;
  `HireLoop` names us too. With none, the `*` groups. A part of the token
  (`scraper`) does not name us.
- Only `Allow` and `Disallow` end a run of `User-agent` lines: a `Crawl-delay`,
  `Sitemap` or blank line between them does not.
- The longest matching pattern wins, `Allow` on a tie. `*` matches any run, a
  trailing `$` the end. An empty `Disallow` allows. `/robots.txt` is always
  allowed.
- Paths and patterns are compared in one form: an encoded character (`%2C`, `%2F`)
  equals the plain one, except `*`, `$`, `?`, `#` and `%`.
- The match walks the pattern's parts with `str.find`, with no regex, so a
  hostile file cannot make it backtrack.
- Crawl-delay is read separately and its group is chosen as before
  (`polite._Rules`): the group's first number counts.
- Only the first 500 KiB and 50,000 lines are read, as Google reads robots.txt,
  and both passes are linear in the file's length. urllib's own parser is not
  run: on Python 3.13 it took minutes on a hostile file, and the API reads
  robots.txt for a company logo from a public route.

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

1. **Workday window read: built (2026-12-22).** A Workday board is paged only as far
   as the two-week window (`workday.md`). A run still reaches only part of Workday. Still not built: a self-check for a board
   whose list is not newest first, which would be cut short. `newest_first` in
   `metrics.json` now covers only the rows a window read returns.
2. **New readers** by the cause table, each after its robots.txt check.
3. **A hot tier:** read the boards of companies with several new early-career
   postings in the last two weeks more often. Reading everything every few minutes
   was rejected: it multiplies requests many times over for postings that appear
   about once a week per company.
4. **Wider shortlist steps**, chosen by `widening` in `metrics.json`: levels such
   as "Software Engineer I" by the years the description asks.
5. **Entry-level H-1B filing history** as its own fact.
