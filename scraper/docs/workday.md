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
  "Posted 30+ Days Ago" is dated 30 days back (`_workday_posted`); one the list
  dates before the last two weeks is not kept.
- Unknown tenant, or the right one on the wrong `wd{N}`: a 422, read as "no such
  board". A careers site that does not exist: a 404.
- **A `-` in the host is a `_` in the tenant's own name** (`_parts`, `api_tenant`): the host
  is `sallie-mae.wd5`, the API path `/wday/cxs/sallie_mae/`. Asked for `sallie-mae` it answers
  the same 422 as a tenant that is gone. Until 2026-12-31 that hid every hyphenated tenant
  that was tried, 10 of the 44 boards a run called "no such board".

## A board that is gone has usually moved

Workday moves tenants to newer data centers and the old address answers 422 with no
redirect. Of 34 boards that were really gone on 2026-12-30, 18 had the same tenant and
site name elsewhere: from `wd1` and `wd5` on `wd115` (11) or `wd504` (6), and from `wd3` on
`wd116` (1). To find one, in this order:

1. The company's own careers page: its Workday link, or an "introduce yourself" link.
2. `nslookup {tenant}.myworkdayjobs.com`: for some tenants it is an alias that names the
   current data center (NXP's named `wd116`), at no request to Workday.
3. `commoncrawl-boards.json`, which can hold the old and the new address.

Then read the new host's robots.txt before the list: Insmed's and Netflix's new sites
forbid it. Ask one host at a time: two scripts at once set off the bot check on
`wd115` and `wd504` within a minute.

## The window read

The Jobs page shows two weeks (`shortlist.RECENT_DAYS`) and the list names newest
postings first (8 of 9 boards, 2026-12-22), so `providers.workday` stops paging after
two pages in a row whose every row is older than `RECENT_DAYS + 1` days. One such
page can be pinned older rows (GlobalFoundries' first page is mostly old, and today's
postings follow). "Posted 30+ Days Ago" is older, and is dated 30 days back
(`_workday_posted`); a row with no readable date is not old, so it never stops a
read. A read stopped that way is whole for the window: its rows are returned. A list
that names oldest postings first would be cut short; none has been seen.

A posting older than the window is no longer listed by its board's read, so
`feed.closings` calls a Workday posting that is old or undated `filtered_out` whether
or not it is listed, and `missed_once` asks no second read for an old one. The API's
closure step (`backend/app/scraper/closures.py`) closes no Workday posting that has
no date or was older than the window at the board's last read. So a posting removed
after it left the window stays open in a student's tracker.

A read that reaches the end of the list counts only if the distinct postings add up
to the count Workday gave, within 1 in 500 (so exactly, under 500 postings: Corewell
Health lists 2 fewer than the 2,074 it counts); otherwise it raises `Incomplete`, which is evidence of
nothing. A board that is capped, or past `WORKDAY_MAX` (5,000 postings), is read
through the window like any other. When the window is not reached first, the capped
one is split by its own facets (`_split_capped`, up to `MAX_FACET_DEPTH` 3): the
real size is the sum two or more facets agree on, each level picks the dimension
whose largest value is smallest, and a slice still at the cap recurses. A board
that cannot be split raises `TooLarge`, and so does one past `WORKDAY_MAX`.

## Several runs to go round

A run reads as many boards as fit in `Provider.budget_s` (12 minutes), least
recently read first (`Store.to_read`), and leaves the rest (`Outcome.DEFERRED`). The
API's worker keeps the same budget and leaves the rest for its next cycle, so other
systems' descriptions and closures do not wait for all of Workday. A deferred board
is simply not read: its postings stay listed and its `last_read_at` does not move.
A board started in time is finished.

**Measured, 2026-12-22**, one lane run on 60 never-read boards from a home network,
cut off at 300 requests: 21 read, 3 gone, 2 refused by robots.txt, 1 403, 6 deferred
after refusals, 27 cut off by the cap; 168 of the 300 requests were refused (56%);
157 s. **Estimate from that:** a 12-minute run reaches roughly 100 to 160 boards, so
going round ~1,650 boards takes 10 or more runs. At one run every 6 hours that is
days, and a posting appears or closes that late.

**From cloud servers Workday answers far less.** Of the 16 snapshot runs on GitHub up
to 2026-12-26, one read 24 boards and most read none, and the live site's Google Cloud
server had read 13 of 1,731 boards in its first day. The same code on a home network
read 12 of 20 in a minute. Jobs on Workday still reach those servers through Simplify's
list (`lists.py`): 634 of the live site's 779 stored Workday jobs came that way.
On 2026-12-28 the live site had ever read 155 of 1,731 boards: most of the newer data
centers' (`wd12` 69 of 75, `wd108` 34 of 36), but 13 of the 1,527 on `wd1`, `wd3` and `wd5`.
GitHub's runs reach other boards than that server does, so each round every stack adds
the snapshot's recent Workday postings it does not hold (`add_missing` in
`backend/app/scraper/snapshot.py`): 81 that day.

**A person can read Workday from home.** `python publish_from_home.py` runs only the
Workday and iCIMS boards and pushes their jobs to the `home-postings` branch, which the
next Scrape jobs run merges into the snapshot. From a Windows laptop on 2026-12-27 one run
read 189 of 1,731 boards in 16 minutes, 25 of them on `wd1`, `wd3` and `wd5`, and found 221
jobs, 59 of them not in GitHub's snapshot. Once a data center is given up on, a run comes
to the end of its list early, so it leaves out boards read in the last 12 hours
(`--not-read-for`) rather than read them again.

**On Windows, "robots.txt disallows us" on every Workday board was a certificate error.**
Windows keeps expired root certificates, OpenSSL picked one, and an unreachable robots.txt
counts as a no. `web._context` leaves expired roots out; every other check stays on.

**The refusals come in spells, not by board.** From the live server that day, 2 of 60
sites on those three data centers answered their robots.txt; under a minute later 10 of
30 that had just refused did. A sitemap or job page is refused like the API.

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

**A refused robots.txt is asked for again, never read as "no rules".** A 4xx means a
site has no rules, and until 2026-12-31 that took in Workday's random 429. Four boards
whose rules forbid us (`thales.wd3/careers`, `mckesson.wd3/sourcer_on_req`,
`candescent.wd501/hiring`, `applied.wd501/applied`) were each read once that way. It now
waits like any refused request, and a board whose rules stay refused is deferred.

**Why boards stay unread** (the live site, 2026-12-31: 167 of 1,770 never read, each
tried 6 or 7 times, so none was waiting its turn):

| Boards | Cause | Can it be read? |
|---|---|---|
| 148 | The careers site's robots.txt disallows it. 71 of the files were read again by hand that day and all 71 do | No, by the employer's choice |
| 13 | 403 "permission denied" from Workday itself, not its bot check: the site is not public | No |
| 2 | 401 "Unable to verify credentials" from Workday itself (Gensler, Redfin) | Not until the employer mends it |
| 3 | Too large (CVS, Dollar Tree, Circle K): over 5,000 postings with the window not reached | Not within a run |
| 1 | Its count ran 2 over its list (Corewell Health) | Yes, since a count within 1 in 500 passes |

A board that is gone ("no such board") was counted as read, since its second such answer
is a complete read with nothing open. Of the 44 that GitHub's run of 2026-12-30 found gone,
34 were (above). The worker logs the reason now, and Scrape Health counts them as gone.

**429s are random here, not a matter of speed.** On 2026-12-22, 20 boards asked
3 s apart from a home network gave 13 answers and 7 refusals with no
`Retry-After`, and the same 7 boards asked again answered differently each time.
The 2026-12-21 GitHub run read none of 1,650 boards: the hold on all of
myworkdayjobs.com doubled to a minute, 63 boards failed and 1,583 were never
reached. So a refused request waits 1, 2, 4, 4, then 4 s (`Provider.refusal_waits`)
and is asked up to five more times, without holding the other boards; a
`Retry-After` does hold the host, up to a minute, requests already waiting included.
A board still refused then is deferred: no failure is recorded and it never rests
for it. After 25 refusals with no answer between them from one Workday data center (`wd1`, `wd5`, `wd12` and so on, the token's second part;
`Provider.refusal_limit`) that data center is taken to be blocking us: its other boards
are deferred and the next run asks again, while the other data centers are still read.
The API's worker does not wait for the next run: it asks the refused boards again after
3 minutes, up to three more times, inside the same 12 minutes (`_read_boards` in
`backend/app/scraper/worker.py`), since the refusals come in spells.
One count for all of Workday used to end the lane for them too. On 2026-12-27, from the
live site's Google Cloud server, the newer data centers (not `wd1`, `wd3` or `wd5`)
answered 23 of 24 requests. The refusals carry `cf-mitigated: challenge`: they are
Cloudflare's bot check. That day `Origin`, `Referer` and `Accept-Language` headers, IPv4
and cookies from the careers page did no better than a plain request (3, 3 and 4 of 14
answered, against 3), and one request every 10 s did no better than one every 6 s.
On 2027-01-01, from a home network, 24 sites on `wd1`, `wd3` and `wd5` answered 16 of 48
requests sent every 0.5 s and 17 of 48 sent every 4 s: a slower pace buys nothing.
Never go round a refusal: no proxies, no copied browser headers and no client that
imitates a browser's connection.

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
