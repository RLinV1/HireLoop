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
  `polite.Robots` allows the list. Plexus is in `boards.csv`; Qualcomm and
  Microsoft are not, for their terms (below, "Followed up 2027-01-01").
- **JazzHR and Jobvite** had readers and no board only because nobody had run a
  curated-list import for them. 74 and 27 boards are now in `boards.csv`.
  Wyetech is on both JazzHR and Lever; the Lever board is retired
  (`discovery-review.json`), since the lists' open links are JazzHR's.
- **Pinpoint** has a reader, and two boards since 2026-12-31.
- **USAJOBS** is read as a list since 2027-01-01, only with a stack's own key
  (`USAJOBS_API_KEY`, `USAJOBS_EMAIL`; `docs/job-pipeline.md`). Its API terms
  allow reusing its public data and forbid sharing a key. Its robots.txt could not
  be read from the cloud workspace; the check runs on every read, so a file that
  disallows the API leaves USAJOBS unread ("robots.txt" in the round's log).

## Checked 2027-01-01: what the lists link to that no reader reads

Raymond asked for more job boards. Of the public lists' links that name no board
in `boards.csv` (Jobright's left out), counted on 2027-01-01, the largest are UKG
(402 links), ADP (289), Dayforce (239), Meta's own site (212), Eightfold tenants
(198, Qualcomm and Microsoft), Paylocity (178), SuccessFactors careers sites on a
company's own host (over 800 across 89 hosts not in `boards.csv`), Paycom (86),
Cornerstone (76), Dover (68), ClearCompany (61), Avature (60), Paycor (38) and
Breezy (25). A link counts once per list, so one job on three lists counts three
times. Each system's robots.txt and terms were read; requests from the cloud
workspace could not reach these hosts, so the checks went through a page reader
and each answer below still needs a live read before a reader is built.

**SuccessFactors careers sites: 10 added.** Their links carry no
`ats=successfactors`, so discovery never proposes them. A site was added when
its search page listed postings the reader's way ("Results 1 – 25 of N" rows),
robots.txt allows `/search/` and `/job/` (every one has the same template:
`Disallow: /services/` and a few sign-up paths, no Crawl-delay), and the terms it
links do not forbid robots: Amtrak, BWXT, Black & Veatch, Bunge, Celestica, Dana,
Hatch, Lincoln Electric, MIT Lincoln Laboratory and the New York Power Authority.

- **Left out for their terms**, each `rejected` in `discovery-review.json`:
  Hubbell, Amrize, Charles River Laboratories, Leonardo DRS, Boston Scientific
  and McCormick. Each site's terms forbid robots, spiders or scrapers, or any
  automated collection.
- **Left out because their search lists nothing without a script**: Skyworks,
  CRH, CNH Industrial, Nutrien, Colgate-Palmolive, Komatsu and Herc Rentals. These
  sites are SuccessFactors' newer careers site, whose list comes from
  `/services/`, which robots.txt disallows. Schaeffler shows a different list
  ("Showing 1 to 100 of N") that the reader does not parse.
- **The 91 SuccessFactors sites already in `boards.csv`**, added on robots.txt
  alone, had their linked terms read on 2027-01-01 (issue #728):
  - **15 retired** (row deleted, `rejected` in `discovery-review.json`), each for
    terms that forbid robots, spiders, scrapers or other automated access: Bausch
    Lomb, CMS Energy (Consumers Energy's terms), CommScope, Entergy, Farmers
    Insurance (scraping to build a database), Halliburton, L3Harris, Lear,
    Mediaocean, Nucor, Qorvo, Sephora (the sephora.com terms its careers site
    links), United Launch Alliance, XPO and Altice USA (optimum.com's terms).
  - **43 link no terms of use** (a privacy notice, an application's or a sale's
    terms, or nothing) and stay.
  - **28 link terms that name no robots** and stay. 24 of them allow copying
    only for personal, non-commercial use, or not without written permission:
    ASSA ABLOY, Sonepar, AGCO, Capgemini, Kodak, Owens Corning (it bars
    scraping only for its widgets), Paramount (Skydance's terms), PartnerRe,
    Phillips 66, Qualitest (quality-ai.com), Westinghouse, Corning, Nestlé,
    BMW Group, Newell Brands, Norfolk Southern, Supermicro, MANN+HUMMEL,
    Primetals (mhi.com), Heraeus, Mohawk, ExxonMobil, Zurich and Edison (whose
    terms bar bots only when they load or disrupt the site). HF Sinclair, CMC,
    PSEG and NASSCO link terms with no copying or robots rule. Whether "personal
    use only" should retire a board too is Raymond's call; none was retired for it.
  - **4 could not be read** from the cloud workspace and stay as they are:
    Gulfstream (its terms page is drawn by script), Huntington Ingalls (its
    terms page refused the page reader), AMETEK (its terms page shows no text
    without a script) and Lincoln Financial (the same).
  - **Dover's site has moved**: `careers.dovercorporation.com` now redirects to
    Workday (`dover.wd103.myworkdayjobs.com/Dover`), so the reader's cross-origin
    redirect check refuses it and the board rests. MANN+HUMMEL's old host also
    redirects, to `careers.mann-hummel.com`. Neither was replaced: the new sites'
    terms and lists were not checked.

**Other systems**, by what their terms and robots.txt say:

| System | Answer |
|---|---|
| UKG | Not read: robots.txt disallows the list (above, 2026-12-22) |
| ADP Workforce Now | Not read: ADP's terms name data scrapers as unauthorized, and its robots.txt redirects to a sign-in page |
| Paycom | Not read: its terms forbid any automated system that extracts or scrapes data |
| Paycor | Not read: its terms forbid any robot, spider or automatic means |
| Dover | Not read: its terms forbid robots and scrapers, and robots.txt disallows `/api/` |
| NEOGOV (governmentjobs.com) | Not read: its terms forbid page-scrapes, robots and spiders |
| Paylocity | Not read: its job feed needs each company's key; the list page draws its jobs by script |
| Dayforce | Not read: its job feed works only where each company turns it on, and its terms ask the company's consent |
| USAJOBS | Possible: an official API with a free key each user registers for; its terms forbid sharing a key, so the live site cannot hold one for everyone |
| Breezy | Best next reader: `https://<company>.breezy.hr/json` lists a board with no sign-in and robots.txt allows it. Its terms forbid access other than its public interfaces, so confirm with a live read that `/json` is one before building |
| Cornerstone | Possible: robots.txt asks `Crawl-delay: 10` and disallows nothing; its terms cover Cornerstone's own site. The list endpoint behind a careers site needs a token and was not confirmed |
| Avature | Possible per company, on the company's own host (Two Sigma's allows `/careers`, not `?qtvc=` links). HTML only |
| Eightfold (Qualcomm, Microsoft) | Reader exists. Whether robots.txt allows `/api/pcsx` on `careers.qualcomm.com` and `apply.careers.microsoft.com` could not be read; check before adding them |
| ClearCompany, isolved | Unknown: robots.txt could not be read |

### Followed up 2027-01-01: Eightfold, Breezy, Cornerstone, Avature

These answers replace the rows above. Each system's terms were read through a
page reader; the cloud workspace still cannot reach these hosts, and the page
reader's own robots.txt check refused every robots.txt below, so none was read.

- **Qualcomm and Microsoft on Eightfold: not added** (issue #727). Both are
  `rejected` in `discovery-review.json`. Qualcomm's careers site links Qualcomm's
  terms of use (`qualcomm.com/site/terms-of-use`), which bar extracting the
  information on its platform and copying ("mirroring") its contents to another
  server without written permission. `apply.careers.microsoft.com` carries
  Microsoft's site footer, whose terms of use (`microsoft.com/legal/terms-of-use`)
  allow the information on its sites for personal, non-commercial use only and
  forbid republishing it. So the terms do not allow a job feed whatever
  robots.txt says. The robots.txt of `careers.qualcomm.com`,
  `qualcomm.eightfold.ai` and `apply.careers.microsoft.com` could not be read
  from here (2026-12-24 saw `Allow: /api/pcsx` on Qualcomm's). The Eightfold
  reader also reads only `{tenant}.eightfold.ai`, not a company's own host.
- **Breezy: not built** (issue #724). Breezy's terms (`breezy.hr/policies/terms`,
  section 5) apply to anyone who uses the service and forbid accessing or
  searching it "by any means other than our publicly supported interfaces (for
  example, "scraping")". Breezy documents no `/json` list: its help center
  offers the career portal and an embed widget, and its developer API
  (`api.breezy.hr/v3`) needs a customer's own key. An undocumented address that
  a page happens to load is not a supported interface, so `/json` is not one.
- **Cornerstone: not confirmed** (issue #726, left open). Cornerstone's own terms
  forbid robots, but they cover only `cornerstoneondemand.com`; a careers site on
  `csod.com` is the customer's, under whatever terms that customer links. The
  first check found the list behind a careers site needs a token; whether any
  list address works without one could not be read from here. A reader needs a
  live read that shows one does, and each company's own terms.
- **Avature: per company** (issue #726). Each careers site runs on the
  company's own terms: Baker McKenzie's, for one, forbid data mining, robots and
  similar gathering tools. A reader would be HTML only and need each company's
  terms and robots.txt read first; none is built.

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
