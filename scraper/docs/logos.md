# Logos

How a company's logo is found, and which hosts are allowed. Reached from
`../CLAUDE.md`, "Logos".

## Read once per board

A live run reads the board page of every board with a posting on the page that
`Store.logos` has not seen (the listing API carries no logo) and keeps the answer: a
URL, or `null` for a page with no logo. Nothing re-reads a logo found, except once
for an upload stored with no website. A page that failed to load records nothing, so
the next run retries; a 404 is a page with no logo. Delete `logos` from `jobs.json`
to read them all again. `internships.html` shows no logos (it renders offline).

**Raise `logos.VERSION` whenever the reader learns a new place to look.** The next
live run then forgets every stored `null` and reads those boards once more
(`store.reread_missing_logos`). Without it a new rule never reaches a board already
read.

With no uploaded logo (or an Ashby one under 64px, which blurs), the CLI's feed
names the company website's favicon through Google's favicon service. The
self-hosted stack never stores or loads that link: it keeps only the website's
registered domain, and the API reads the site's own icon once and serves it from
its database (`backend/app/services/company_logos.py`, `GET /company-logos/<domain>`).
`COMPANY_LOGOS=0` turns off both the board page reads and the website reads. The website must come
from the board: Ashby's `publicWebsite`, a Workable account's `url`, a Workday
careers site's `homePageURL`, a Lever board's footer link, a Greenhouse board's logo
link (`boardConfiguration.logo.href`), a Greenhouse or Lever board's job
descriptions, or where the board redirects. The logo link, descriptions and
redirects count only when the domain's name is in the board token or company name
(`logos.stated_site`): descriptions also link eeoc.gov and social sites, and a
board can redirect to a vendor. **Never a website guessed from a company name.**

**`Provider.logo_pattern` accepts only each hiring system's own image host, and
those hosts must match `frontend/next.config.ts`'s `images.remotePatterns`
exactly.** The optimizer is off today (`images.unoptimized: true`), but once it
is back on, `next/image` throws on any other host, which fails the whole Jobs
page, not one card.

Per system:

- Greenhouse is read from `job-boards.greenhouse.io` (`boards.` redirects there
  cross-origin).
- Lever's `og:image` is a banner, so its header `<img>` is used, from either form
  of its bucket's host. Lever's descriptions come from its postings API
  (`logos.LEVER_JOBS`), which stays public when a company hides its pages.
- Workable's board page is a script shell, so the logo is read from the account JSON.
- BambooHR's logo is in the careers page's JSON (`"logo":{"url":...}`), PNGs served
  as `application/octet-stream`, so `*.bamboohr.com` is allowed.
- Rippling's is a signed, expiring URL, and iCIMS, Oracle and Recruitee's are not
  read: those cards show initials.
- **Workday gives only a website.** Its logo is a wide banner, so it has no
  `logo_pattern`. The reader takes the settings JSON's `homePageURL`
  (`/wday/cxs/{tenant}/{site}/approot`), unless it points back at Workday, else the
  JSON through `stated_site` (which finds a privacy policy on the company's site and
  skips one on a vendor). It matches on the tenant, not the token.

## The company domain

**The card draws its logo from Brandfetch by the company's own domain** when the
frontend has `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID`; without it the card falls back to
the board's own image or favicon, then initials. The feed row's `company_domain`
(`logos.company_domain`) is the checked website if the board has one, else the
website the board named (`Store.websites`, kept beside an uploaded logo too), else
the website the favicon came from, cut to the registered domain
(`careers.gevernova.com` becomes `gevernova.com`). A hiring vendor's site gives none
(`VENDOR_DOMAINS`): a vendor's logo would be drawn for the company. The value must
pass the backend's CHECK (`DOMAIN`).

A board read for an upload before websites were kept is read once more
(`logos.needs_read`), with no `VERSION` bump. Brandfetch misses careers-site domains
(`amentumcareers.com`) and a careers site's logo can be a careers banner; the
checked list fixes those.

## Checked websites

`checked_websites.csv` holds each board's company website where the board names none
or the wrong one, keyed by board (`ats/token`; an iCIMS token is the host's first
label). It wins over everything and reaches boards the reader never reads (iCIMS,
Oracle). **A row goes in only after checks**: a script checks that the site loads
and that its name matches the company or the board, and a person opens every row
that fails. Never a website guessed from a name with no check: "Global
Infrastructure" once resolved to an investment firm. A site that refuses scripts is
no reason to leave a row out: Brandfetch's logo for the domain is a second check.

## The board's own address, checked by the scraper

For boards that name no website, the scraper runs the script check itself, once per
board (`logos.board_address`, `logos.check_addresses`, `Store.addresses`):

- **A Jibe or SuccessFactors board** lives on the company's careers site
  (`careers.garmin.com`), so its host's registered domain is evidence. It passes when
  the domain's name is in the company's name or starts with it, the company's
  initials start it, or the home page's title names the company's first word. A host
  on Jibe's own `jibeapply.com` gives none.
- **A Workday tenant** is only a guess (`{tenant}.com`). It passes only when the home
  page's title holds the company's whole name, two words or more. A one-word name is
  in too many titles (`denver.com` is a media company, not the city).
- **The home page is read at `www.` first**: most bare domains redirect there, and
  `web.get` refuses a redirect to another host, which otherwise read as robots.txt
  refusing us. A redirect between hosts of the same domain is followed.
- A pass or a fail is kept; a site that did not answer is asked again next run. A
  person's row wins.

**What is left is flagged every run**: `metrics.json`'s `boards_without_domain` and
the log list each board whose roles go out with no domain, most roles first. Work
down it into `checked_websites.csv`, never into the database, which the next import
overwrites.

## Wikidata proposals

`domain_pr.py` and `workit_scraper/wikidata.py` can propose rows for that list from
Wikidata's official-website property (CC0 data). The old setup ran it daily and
opened a pull request; here run it by hand and review the rows yourself. A name is
not a key, so an answer counts only when `wikidata.pick`'s rules all pass:

- the item's English label or an alias is the company's name (ignoring case,
  punctuation, a parenthesis and trailing legal words);
- it names one official website on one registered domain, not a vendor's, and is
  not dissolved;
- it is not a kind of thing that never hires (`NOT_EMPLOYERS`: a racehorse, a band, a
  town, a TV channel);
- no other item of that name names another domain;
- a one-word name's domain is its own name, or its name and a company word
  (`own_domain`).

Each row's note names the item and its description, so a reviewer sees at a glance
whether it is the employer. Remove a wrong row before keeping the file: a wrong row
is another company's logo on real cards. `company-domains.json` records every board
looked up, so a removed row is never proposed again; a board with no answer is asked
again after `RETRY_DAYS` (60), up to `LIMIT` (150) boards a run.

**It is the one part of the scraper that bypasses `polite.Robots`.** Wikidata's
robots.txt disallows `/w/` to crawlers, while its API etiquette welcomes a named
script that asks one thing at a time (`PACE_S`) and honours `maxlag`. It reads only
the API and never runs inside a scrape.
