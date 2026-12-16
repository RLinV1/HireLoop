# Workday: how its company job boards are read

Workday is what most large and non-tech employers hire through. A company can run
several careers sites. A board's address is `{tenant}.wd{N}.myworkdayjobs.com/{site}`,
so its token is `{tenant}.wd{N}/{site}` (`nvidia.wd5/nvidiaexternalcareersite`); all
three parts are needed. Links on `wd{N}.myworkdaysite.com/recruiting/{tenant}/{site}`
name the same board and are read on the tenant's own host.

## The API

It is not a documented public API. The list is what the careers page itself calls,
`POST /wday/cxs/{tenant}/{site}/jobs` with `{"appliedFacets": {}, "limit": 20,
"offset": n, "searchText": ""}`; a posting's record is a `GET` on its path under
the same prefix. If Workday changes it, the Workday lane fails loudly and the
others carry on.

- **20 postings a request**; a larger `limit` is a 400. `total` comes on the first
  page only.
- **The count stops at 2,000.** A board answering exactly 2,000 is capped, and an
  offset past 2,000 returns the first page again.
- **`searchText` is no filter to trust**: it searches descriptions ("intern" finds
  "international") and missed many early-career titles. No board is read by search.
- A record's `startDate` is the day the posting went up, not when the job starts.
  The list's `postedOn` is only relative ("Posted 3 Days Ago").
  "Posted 30+ Days Ago" gives no date (`_workday_posted`), so such a posting is
  dated by when it was first seen; one the list dates before the last two weeks
  is not kept.
- Unknown tenant, or the right one on the wrong `wd{N}`: a 422, read as "no such
  board". A careers site that does not exist: a 404.

## Whole or not at all

Each board is read whole or not at all (`providers.workday`). Every page is read,
and the read counts only if the distinct postings add up to the count Workday gave;
otherwise it raises `Incomplete`, which is evidence of nothing. A capped board is
split by its own facets (`_split_capped`, up to `MAX_FACET_DEPTH` 3): the real size
is the sum two or more facets agree on, each level picks the dimension whose
largest value is smallest, and a slice still at the cap recurses. A board that
cannot be split raises `TooLarge`, and so does any board past `WORKDAY_MAX` (5,000
postings, 250 requests): big retail and hospital chains.

## Several runs to go round

A run reads as many boards as fit in `Provider.budget_s` (12 minutes), least
recently read first (`Store.to_read`), and leaves the rest (`Outcome.DEFERRED`). A
deferred board is simply not read: its postings stay listed, its `last_read_at`
does not move, and it is first in line next run. A board started in time is always
finished. Reading every board would take tens of thousands of requests, so each
board is read about every fourth run. The accepted cost: a new posting on a Workday
board can appear about half a day late, and a closed one stays listed as long.

## Politeness

Every tenant has its own robots.txt. Most name their careers sites
(`Allow: /NVIDIAExternalCareerSite/`), and some `Disallow` the very site the lists
link (Caterpillar, Citi, eBay and others). Reading such a site through the API would
read what the employer asked crawlers to leave alone, so `providers.robots_urls`
checks the careers site as well as the API, and those boards are skipped. Workday's
paths are case-blind, and so is our reading of its robots.txt (`polite.FOLD_CASE`).
Robots files are read as the lane reaches each host. All of Workday is one pace
(`polite.SHARED_PACE`), ten requests a second at most. A 429 is retried once.

## The card's facts

- Job type is `timeType` through `details.job_type_label`.
- Work style is `remoteType`, which each employer words its own way (~80
  wordings), read by `_workday_work_style`: a refusal of remote is on site, any
  hybrid is hybrid, then remote, then on site. Most postings have none, and the
  usual rules decide.
- Location is the list's `locationsText`, except "3 Locations", which is no place:
  the record's `location` and `additionalLocations` are joined with "; " into
  `Page.offices`. Kept apart, the backend's location resolver, which splits on ";",
  found no place for many roles.
- Pay is read from the description. There is no department field.
- **The logo is the company website's favicon.** The careers page's logo is a wide
  banner, an SVG, or `text/plain`, so the logo reader reads the site's settings
  (`GET /wday/cxs/{tenant}/{site}/approot`) and takes the website they link
  (`logos.md`).

## A job on two careers sites is one role

Autodesk lists interns on `ext` and `uni`, others on up to three sites, each copy
with its own apply URL. Workday calls the job a requisition and each copy a
posting of it, so `shortlist.pick` merges Workday postings with the same company,
tenant and requisition number (`_requisition`) into one role with every copy's
places. This is the one exception to "each URL is its own job": only Workday, and
only the same number at the same company.

- **The number is the record's `jobReqId`** (`Page.requisition`, from
  `describe_workday`). The path is no substitute: stripping `-digits` merged
  unrelated Amgen roles. A posting whose record was not read has no number and
  stays its own role.
- **The role links the student site** (`_lead`): the copy whose site name says it
  is for students (`STUDENT_SITE`: `uni`, `univ_careers`, `campus`, `intern`, and
  so on), never a `private` one, then the oldest copy, then the first URL, so the
  link holds from run to run. The role's title, description and facts are that
  copy's.
- Postings that only look alike on different requisitions are different openings
  and stay apart.
