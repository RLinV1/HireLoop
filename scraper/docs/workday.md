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

## The window read

The Jobs page shows two weeks (`shortlist.RECENT_DAYS`) and the list names newest
postings first (8 of 9 boards, 2026-12-22), so `providers.workday` stops paging at
the first page, after the first, whose every row is older than `RECENT_DAYS + 1`
days. "Posted 30+ Days Ago" is older; a row with no readable date is not old, so it
never stops a read. The first page never stops one: it can carry pinned older rows
(GlobalFoundries' starts with a page of them, and today's postings follow). A read
stopped that way is whole for the window: its rows are returned. A list that names
oldest postings first would be cut short, and no such board has been seen.

A posting older than the window is no longer listed by its board's read, so
`feed.closings` calls it `filtered_out` whether or not it is listed, `missed_once`
asks no second read for it, and the API's closure step leaves a Workday posting
older than the window alone (`backend/app/scraper/closures.py`).

A read that reaches the end of the list counts only if the distinct postings add up
to the count Workday gave; otherwise it raises `Incomplete`, which is evidence of
nothing. A board that is capped, or past `WORKDAY_MAX` (5,000 postings), is read
through the window like any other. When the window is not reached first, the capped
one is split by its own facets (`_split_capped`, up to `MAX_FACET_DEPTH` 3): the
real size is the sum two or more facets agree on, each level picks the dimension
whose largest value is smallest, and a slice still at the cap recurses. A board
that cannot be split raises `TooLarge`, and so does one past `WORKDAY_MAX`.

## Several runs to go round

A run reads as many boards as fit in `Provider.budget_s` (12 minutes), least
recently read first (`Store.to_read`), and leaves the rest (`Outcome.DEFERRED`). A
deferred board is simply not read: its postings stay listed, its `last_read_at`
does not move, and it is first in line next run. A board started in time is always
finished. The accepted cost: a new posting on a Workday board can appear hours
late, and a closed one stays listed as long.

## Politeness

Every tenant has its own robots.txt. Most name their careers sites
(`Allow: /NVIDIAExternalCareerSite/`), and some `Disallow` the very site the lists
link (Caterpillar, Citi, eBay and others). Reading such a site through the API would
read what the employer asked crawlers to leave alone, so `providers.robots_urls`
checks the careers site as well as the API, and those boards are skipped. Workday's
paths are case-blind, and so is our reading of its robots.txt (`polite.FOLD_CASE`).
Robots files are read as the lane reaches each host. All of Workday is one pace
(`polite.SHARED_PACE`), one request every half second (`Provider.delay_s`),
retries included.

**429s are random here, not a matter of speed.** On 2026-12-22, 20 boards asked
3 s apart from a home network gave 13 answers and 7 refusals with no
`Retry-After`, and the same 7 boards asked again answered differently each time.
The 2026-12-21 GitHub run read none of 1,650 boards: the hold on all of
myworkdayjobs.com doubled to a minute, 63 boards failed and 1,583 were never
reached. So a refused request waits 1, 2, then 4 s (`Provider.refusal_waits`) and
is asked up to three more times, without holding the other boards; a `Retry-After`
does hold the host, up to a minute. After 25 refusals with no answer between them
(`Provider.refusal_limit`) the site is taken to be blocking us: the lane ends, its
other boards are deferred, and the next run asks again. Never go round a refusal.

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
