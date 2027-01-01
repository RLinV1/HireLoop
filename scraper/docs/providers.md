# Providers: notes per hiring system

Quirks of each hiring system's reader, found the hard way. Greenhouse, Lever
and Ashby are documented in their own modules under
`workit_scraper/providers/systems/`; Workday is in `workday.md`. The rules for
adding a provider are in `../CLAUDE.md`. Each reader's test is built from real
recorded responses (`tests/fixtures/providers/`).

## Workable

- Lists through the careers widget (`/api/v1/widget/accounts/{slug}`). A kept
  posting's page comes from `/api/v2/accounts/{slug}/jobs/{shortcode}`. Only the
  page says hybrid (`workplace`) and pay (`salary_from`, `salary_to`,
  `salary_frequency`).
- The widget lists a job once per location under one shortcode, so rows are
  merged on it. A location marked `hidden` stays hidden.
- `published_on` is the date, not `created_at` (a job can be created years
  before it is posted).
- The logo comes from the account JSON (`/api/v1/accounts/{slug}`), never
  `open_graph_logo`.

## Recruitee

- One list (`/api/offers/`) has everything. The location is the place names the
  employer typed (`locations[].name`). The split city and state beside them are
  form defaults, and `location` is just "Remote job" on any remote posting.
- Three work-style flags can be set together. Remote wins.
- Salary amounts are strings.
- A company that left Recruitee still answers 404, but its robots.txt redirects
  to recruitee.com, which counts as no answer, so the board shows as
  "unreachable", not "no such board". Harmless.
- No logo reader: the board page is too big.

## BambooHR

- Lists `/careers/list`; a kept posting's `/careers/{id}/detail` gives the
  description, `datePosted`, `locationType` (0 on site, 1 remote, 2 hybrid) and
  free-text `compensation` (labelled "Compensation:" and read by `details.pay`).
- A slug that is not a board redirects to www.bamboohr.com instead of a 404;
  `bamboohr()` turns that into `BoardNotFound`.
- The logo is in the careers page's JSON, served as `application/octet-stream`;
  `next/image` accepts it because it sniffs the bytes.

## Rippling

- The API is open and keyless but not a documented one (an accepted risk):
  `GET https://api.rippling.com/platform/api/ats/v2/board/{slug}/jobs?page=0&pageSize=1000`
  lists a board, `.../jobs/{id}` is one record, an unknown board is a 404. 1,000
  is the largest page it accepts (1,001 is a 400). Its counts are of rows (one
  per job and office). A board that reports a second page is skipped as too
  large, and an answer without a list or a count is a failed read, never an
  empty board. `api.rippling.com` has no robots.txt.
- Not `ats.rippling.com/api/v2/...`: it has answered 403 behind a Cloudflare bot
  check since 2026-12-18. The careers pages a person opens stay there.
- The list has a job once per office under one id; rows are merged and places
  joined with "; ".
- Only the list states the work model (`workplaceType`), and only the record has
  the description, date, employment type and pay. The list's work model rides on
  `Job.work_style`. Remote wins over hybrid over on site.
- The description has two HTML parts, `company` then `role`. Pay is a range per
  office; the card takes the widest when currency and frequency agree.
- No logo: the board's logo is a signed, expiring URL.
- Unknown: what this API answers for a board whose company redirects off
  Rippling (the old careers-site API redirected, which `web.get` refuses). A
  redirect to another origin still reads as a failed board.

## iCIMS

- Each company is its own host, `{prefix}-{company}.icims.com`, and the prefix
  varies, so the token is the whole host label.
- **A board is its sitemap** (`/sitemap.xml`): every open job's URL in one
  request. Anything that is not a `<urlset>` (an index of sitemaps) is a failed
  read, never an empty board.
- The list names a job only by its URL slug. Only kept jobs' pages are read, and
  the page's title replaces the slug for good (`Provider.page_title`,
  `store.carry`). `_icims_title` writes "co-op" as "coop", or the filter drops
  every co-op. Check a new stage word against a slug before trusting it.
- A job page carries schema.org `JobPosting` JSON-LD (title, `datePosted`,
  `employmentType`, places, description). iCIMS writes "UNAVAILABLE" in empty
  fields; leave those out. The page is read at `/jobs/{id}/job?in_iframe=1`.
- robots.txt is read as each host is reached, one paced read per host. An
  unreachable robots.txt skips the board for the run.
- No logo: the page names only a website, often "UNAVAILABLE".
- **iCIMS took every customer's site offline on 2026-12-17** after a possible
  security incident. The hosts still resolve to a name with no address, so their
  boards are reported as "unreachable" (as "robots.txt" until 2026-12-31, which read
  as a refusal). On 2026-12-31 none of the 317 had an address, from a home network,
  two public DNS resolvers and the live server alike, so Scrape Health's 0 of 317 is
  true. Jibe's sites are iCIMS's too and failed with them. No board or posting is closed by it, and resting boards
  are asked again within a day, so nothing needs changing when iCIMS returns.

## Oracle Cloud

- Each company is a tenant host `{id}.fa.{dc}.oraclecloud.com` with one or more
  careers sites, so the token is `{host}/{site}` (`edbz.fa.us2/CX`).
- The list is `recruitingCEJobRequisitions` with `finder=findReqs;siteNumber=...,
  limit=200,offset=n`. It answers at most 200 a request; the first page carries
  `TotalJobsCount`. The lane has a 12-minute budget, least recently read first,
  and a size cap (`ORACLE_MAX`, 7,500, so JP Morgan Chase fits).
- **The count can run a few ahead of the list.** BNY counts 1,093 and lists the
  same 1,090 on every read. A read is whole when it is at most 3 short and that
  is 2% or less, or one in 500 short, or one; fewer is `Incomplete`.
- **A careers site's code keeps its case** (`Provider.keeps_case`): a job's record
  leaves out the employer's own fields for any other spelling, and pay is only
  there. Two sites of one tenant list different jobs, so each is its own board.
- The list's date is a bare day, the record's an exact time; the record wins
  (`Provider.page_date`). Without it every role went back to midnight on its
  second run.
- The work model (`WorkplaceType`) is only in the list and rides on
  `Job.work_style`. The record (`recruitingCEJobRequisitionDetails`) has the
  description in parts and `requisitionFlexFields`, each read as a "Prompt:
  Value" line so the pay reader finds a range.
- A tenant that does not exist has no host, so its robots.txt cannot be reached
  and the board is skipped. No logo.

## TikTok, Jibe, SuccessFactors

Each pages (`Provider.paged`), and each read is whole or nothing (`Incomplete`).
Tests: `tests/test_more_providers.py`.

- **TikTok** has two boards on one reader (`registry.TIKTOK_SITES`):
  `tiktok/lifeattiktok` and ByteDance's `tiktok/joinbytedance`, whose list is on
  `jobs.bytedance.com`. Each is the POST its own search makes, which answers
  "invalid request" without a `website-path` header (`tiktok`, `en`). About 4,300
  and 1,300 postings, 200 a request, with descriptions and no date field: a
  posting is dated by its 19-digit id, whose top half (`id >> 32`) is its
  creation time (400 live TikTok rows: 2022-06 to 2026-12-22, none in the
  future). Before 2015 or in the future is no date. ByteDance's Job
  Site on the Jobs page is "company" (`job_sites.BYTEDANCE_URL_PATTERN`).
- **Jibe** is a company's own careers site that fronts iCIMS
  (`careers.amd.com/jobs/{id}?icims=1`). `/api/jobs` lists every posting with its
  description, 100 a request. The board is the site's host, and only rows marked
  `ats_code: icims` are kept. Jibe sites publish `Crawl-delay: 5`. A site can list
  a posting twice, so the rows served must add up to the count and a twice-listed
  posting is kept once. A site over `JIBE_MAX` (5,000) is skipped after its first
  page. A posting's `apply_url` is its careers-site address
  (`?icims=1`). The direct form the site's list names
  (`https://<tenant>.icims.com/jobs/<id>/login`) is kept as `form_url`, an https
  `icims.com` form only and never an `internal-` site, so Auto Apply can open
  it (about 2,800 postings of 83 companies). `apply_url` does not change, so no
  posting is added or duplicated.
- **SuccessFactors** is read from a career site's search page
  (`/search/?q=&startrow=N`), HTML, plus each kept posting's page. The board is the
  host marked `?ats=successfactors`. **Sort by title**: in its default order a
  site repeated postings across pages and left others out. A read that saw every
  counted posting is whole even if pages overlapped. As on Oracle, the count can
  run a little over what the site serves, so a read that reached an empty page with
  no overlap is whole within about 1 in 500 of the count (at least 1). Further
  short, or no row at all under a count, is `Incomplete`: an empty page once passed
  25 of 938 as whole would close the 913 it never served. A site draws its
  list as table rows or as tiles ("Showing 1 to 25 of N Jobs"); both are read, and
  a tile with no place takes the posting's own page's. A page with no count
  is an empty board only when it says it has no results: without that check, ten
  tile sites and three that list by script passed as empty. Its
  robots.txt disallows the RSS feed, so the search page is the only list. A
  posting's id is its path.

## Amazon, TalentBrew, DirectApply

Tests: `tests/test_company_boards.py`. Their Job Site is "company".

- An answer with no posting is `Incomplete` for Amazon, TalentBrew and DirectApply, never an
  empty board: a renamed category answers `hits` 0 with no error, and two empty
  reads close every posting. Amazon names each of a posting's `locations`.
- **Amazon** (`amazon/amazon`) reads only `business_category=studentprograms` of
  `amazon.jobs/en/search.json`, newest first, 100 a request (695 postings on
  2026-12-24, of over 10,000). Over `AMAZON_MAX` the filter has stopped working
  and the board is skipped. The list has descriptions and dates.
- **TalentBrew** (Radancy; the token is the careers site's host) is read from
  `/sitemap.xml`, since robots.txt disallows `/search-jobs/`. Title and city are
  the URL's slugs until a kept posting's page gives its schema.org JobPosting.
  In the stack the page's title is written then (`scraper/descriptions.py`, for
  `Provider.page_title`, so iCIMS too), and the import keeps it over a slug.
  Recent iCIMS rows read before that are read once more (data migration
  `e5c1a9b47d20`; `PAGE_VERSION` would re-read every system's pages). Role tags
  follow the page's title. A read that gives no description leaves a described
  posting as it was.
- **DirectApply** (JobSync; the token is the careers site's host) is read by
  TalentBrew's code from `/sitemap.xml`, whose URLs are
  `/jobs/view/{title}/{city-ST-US}/{id}/`. The one board is EchoStar's
  (787 postings on 2026-12-31), which also hires for DISH TV and Boost Mobile:
  `_NAMES_AT` in the backend's `same_job.py` joins those names to it. The
  sitemap's `lastmod` is not used as a date; the posting's page has `datePosted`.

## Left out (checked 2026-12-24)

- **IBM**: `careers.ibm.com` (Avature) answers our requests with an AWS WAF
  challenge, and its search API's host answers robots.txt with a redirect, which
  the check reads as disallowed.
- **CGI** (Njoyn): neither its list nor a posting's page gives a date (the job
  number holds only the month), and a read is 61 requests of 375 KB for 72 kept
  postings.
- **Infosys**: `career.infosys.com` answers 403, and `digitalcareers.infosys.com`
  is a landing page with no job list.

## Phenom and BrassRing

- **Phenom** (jobs.baesystems.com) is read from the site's own `/widgets`
  search, 500 postings a request (it gives no more). The token is the host and
  its locale path. **All pages share one cookie session**: without it pages
  overlapped and BAE Systems read 1,773 of 2,035 postings. The list has only a
  teaser, so each kept posting's page is read for its JSON-LD. A posting is
  dated by the earlier of `dateCreated` and `postedDate`: BAE's `postedDate`
  is a re-index stamp, and the page's `datePosted` can be a later one, so it is
  not used. A search answer without `status` 200, or a job page without the
  posting, is unread.
- **BrassRing** (sjobs.brassring.com) has one public list: the search page
  starts an anonymous session (cookies, a request token, a session value) and
  the list answers only within it, 50 a request, descriptions included. The
  token is `partnerid=N&siteid=N`. **Sort by requisition** (`AutoReq`): sorted
  by date, General Atomics read 859 of 927. Each site names its own title and
  place fields on the search page. The only date is "last updated", so the
  store keeps the earliest date seen (`Provider.first_date`, Phenom's too).
  The backend import does the same by link (`_MOVING_DATES` in
  `import_jobs.py`: add a new Phenom site's host there), and the worker imports
  their old postings, so a later edit is known to be one.
- General Atomics' site 25539/5313 lists all US jobs, GA-ASI's too. Its
  internship site (5310) repeats 47 of its 50 postings under other links, so
  it is not in `boards.csv`.

## Careers sites that refuse us

Checked 2026-12-24. Lockheed Martin (lockheedmartinjobs.com): its robots.txt
redirects to another host, which `web.get` refuses, so nothing there is read.
Qualcomm: its Workday site lists nothing. The robots.txt of
careers.qualcomm.com (Eightfold) has `Disallow: /` then longer `Allow` lines
for `/careers` and `/api/pcsx`, so it now allows the Eightfold reader, but
Qualcomm's terms bar extracting and mirroring its content, so no board is added
(`docs/coverage.md`, "Followed up 2027-01-01").

## Others

- **SmartRecruiters**: a reader exists (`test_smartrecruiters.py`), but
  robots.txt disallows bots, so every SmartRecruiters board
  is skipped with reason "robots.txt". No provider may skip the robots check.
- **Eightfold, JazzHR, Jobvite, Pinpoint**: readers exist in `providers/systems/`;
  see their modules and tests (`test_eightfold.py`, `test_jazzhr.py`,
  `test_jobvite.py`, `test_pinpoint.py`). Eightfold boards are all skipped for
  robots.txt (`docs/coverage.md`). A Jobvite board is a table or a list; in a
  list the link holds the title and the location blocks, so the title is read
  from its own block and stripped of tags. Its board page cuts a category at 20
  and links "Show More" to `/{slug}/search?c=<category>&p=0`, 50 a page with
  "x-y of N"; a short count is `Incomplete`. Some detail pages have no JSON-LD:
  the description and places then come from the HTML, and there is no date. A
  JazzHR board names a location by a map-marker list item or, on a table board,
  a location cell.
- Not read: UKG (`docs/coverage.md`), employers' own careers sites (Apple, Tesla), Avature, Taleo,
  Paylocity.
