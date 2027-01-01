# job-sources Specification

## Purpose

Where the Jobs page's postings come from besides company job boards: Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's public GitHub lists, read by the stack's `jobs` service (`backend/app/scraper/lists.py`).

## Requirements

### Requirement: Postings from Simplify's and Jobright's public lists

Each `jobs` round SHALL, after the board cycle and unless `JOBS_LISTS=0`, read
Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's public GitHub lists, for every field they cover, and add
each posting from the last two weeks as a job whose `source` names the list. A
posting the list gives no date SHALL be added.

#### Scenario: A posting only a list names
- **WHEN** Simplify's list names an active posting of any category from the last two weeks that no board read found
- **THEN** the Jobs page lists it with Simplify's apply link and `source` `simplify`

#### Scenario: A job outside software
- **WHEN** Jobright's accounting internship list names a job from the last two weeks
- **THEN** the Jobs page lists it as an internship with `source` `jobright`

#### Scenario: A job older than two weeks
- **WHEN** a list names a job first listed more than two weeks ago that is not stored
- **THEN** it is not added

#### Scenario: A stored job grows old
- **WHEN** a stored job passes two weeks and its list still names it
- **THEN** it stays open

#### Scenario: Turned off
- **WHEN** `JOBS_LISTS` is `0`
- **THEN** the round reads no list and adds no list posting

#### Scenario: A SpeedyApply posting with pay
- **WHEN** SpeedyApply's list names a posting at $62/hr that nothing else holds
- **THEN** the Jobs page lists it with the employer's link, `source` `speedyapply` and $62 an hour

### Requirement: An Oracle board a few postings short of its count is whole

The scraper SHALL count an Oracle board as read when it lists up to 3 postings
fewer than its count and that is 2% or less of the count. It SHALL also allow
one posting short, or one in 500. A larger shortfall SHALL count as unread.

#### Scenario: Two counted postings are never listed
- **WHEN** a board counts 110 postings and lists 108
- **THEN** the board is read and its postings are kept

#### Scenario: Too many are missing
- **WHEN** a board counts 110 postings and lists 106
- **THEN** the board counts as unread and none of its postings close

### Requirement: A board's own posting wins

A list posting SHALL NOT be added when a board-read job has the same link, the
same posting number on the same site, or is open and is the same job by
company, title and place. A job more than one list names SHALL be added once, from
the first of Simplify, SpeedyApply, coawp, CareerKernel and Jobright that names it. A job
stating no level, or an experienced one, SHALL NOT be taken as the same job as one whose
title says new grad.

#### Scenario: Same posting behind another link shape
- **WHEN** Simplify lists `jobs.ashbyhq.com/acme/<id>/application` and a board read found `jobs.ashbyhq.com/acme/<id>`
- **THEN** only the board's job is listed

#### Scenario: A board finds a list posting later
- **WHEN** a board read finds a posting a list added earlier, under another link
- **THEN** the next round closes the list's copy with reason `replaced`

#### Scenario: Two lists name one posting
- **WHEN** Simplify and SpeedyApply both name posting JR123456 on one company's Workday site
- **THEN** only Simplify's is listed

#### Scenario: The same title with and without a level
- **WHEN** Simplify lists "Data Analyst, New Grad" and CareerKernel lists "Data Analyst", stating no level, at one company and place
- **THEN** both are listed

### Requirement: A Jibe posting keeps the iCIMS form its list names

When a company's own job list names a direct iCIMS form for a posting, the scraper SHALL keep it as the posting's `form_url`: an https `icims.com` address only, and never an internal-employee site. The posting's `apply_url` SHALL NOT change.

#### Scenario: A list names the form

- **WHEN** a Jibe site's list names `https://acme.icims.com/jobs/123/login` for a posting
- **THEN** the posting keeps its careers-site `apply_url` and gains that `form_url`

#### Scenario: An internal site or another host

- **WHEN** the list names an `internal-` iCIMS site, an http address, or another host
- **THEN** the posting has no `form_url`

### Requirement: Auto Apply opens the form a posting's own list names

When a posting's `apply_url` is not on a hiring system the extension fills but its `form_url` is, the form Auto Apply opens SHALL be `form_url`. No posting or application SHALL be added for it.

#### Scenario: A posting on a careers site

- **WHEN** a posting's `apply_url` is on a company's careers site and its `form_url` is an iCIMS form
- **THEN** the posting is taken by Auto Apply and opens on that form, and the job list still has one posting

### Requirement: A page on that form is matched to its posting

The resume and ATS score lookup, saving or tracking a job by its link, and linking a cover letter SHALL match a page on a posting's `form_url`, with or without its `/login` step, to that posting.

#### Scenario: The applicant opens the form

- **WHEN** the applicant opens the iCIMS form of a listed posting
- **THEN** the lookup finds that posting for its resume and ATS score

#### Scenario: The applicant tracks the job from the form

- **WHEN** the applicant saves or tracks the job while on that form
- **THEN** the listed posting is saved, and no second posting is added

### Requirement: Only a whole list read closes its postings

A list posting SHALL close (`gone_from_board`) only when its list was read whole
and no longer names it. A list that failed or listed nothing SHALL close none.
A Jobright internship SHALL NOT close for leaving its list until it is 120 days old.
A board feed's import SHALL NOT close a list posting.

#### Scenario: A list fails to load
- **WHEN** Jobright's file cannot be read in a round
- **THEN** every open Jobright posting stays open

### Requirement: A scheduled scrape refreshes the repo's job postings snapshot

A GitHub Actions workflow SHALL run the scraper every 6 hours and publish its
feed, gzipped as `feed.json.gz`, as the only commit on the repo's
`job-postings` branch, never on `main` and never through a pull request. It
SHALL NOT publish a feed that does not parse as the backend's job rows, is
empty, or holds fewer than half the last published postings still inside the
two week window (dated in the last 14 days, or undated), unless run by hand
with `allow_drop`.

#### Scenario: A normal run
- **WHEN** the scheduled run's feed parses and keeps at least half the last published postings still inside the window
- **THEN** the `job-postings` branch holds one commit with the new `feed.json.gz`, and `main`, its checks and its releases are untouched

#### Scenario: A broken scrape
- **WHEN** a run's feed holds under half the last published postings still inside the window
- **THEN** the workflow fails and the published snapshot stays as it was

#### Scenario: Postings aged out
- **WHEN** most of the last published postings are now older than two weeks and the new feed holds most of the rest
- **THEN** the feed is published

#### Scenario: Nothing changed
- **WHEN** the new feed is identical to the last published one
- **THEN** nothing is pushed

### Requirement: An empty stack's Jobs page starts from the snapshot

Before its first round, the `jobs` service SHALL import the job postings
snapshot when the database holds no scraped board job and `JOBS_SNAPSHOT` is
not `0`: the copy at `JOBS_SNAPSHOT_URL` when it downloads and parses, else the
copy in the image. A stack that already holds scraped jobs SHALL NOT be
seeded.

#### Scenario: A fresh install
- **WHEN** a new stack starts for the first time with internet access
- **THEN** the Jobs page lists the repo's newest snapshot before the first scrape finishes

#### Scenario: Offline, or a snapshot from a newer schema
- **WHEN** the download fails or does not parse
- **THEN** the copy in the image is imported

#### Scenario: A stack that already scraped
- **WHEN** the database already holds scraped board jobs
- **THEN** nothing is imported from the snapshot

### Requirement: Seeded postings no board read finds again close

Each round SHALL close, with reason `unknown`, a published board posting that
no complete board read has listed and that has not changed for two days (a
`myworkdayjobs.com` posting: two weeks), but only once some board has had two
complete reads.

#### Scenario: A posting closed before the stack started
- **WHEN** a seeded posting is listed by no board read for two days after some board's second complete read
- **THEN** it closes with reason `unknown`

#### Scenario: A Workday posting not reached yet
- **WHEN** a seeded Workday posting is three days old and no run has reached its board
- **THEN** it stays open

#### Scenario: A stack that cannot reach the internet
- **WHEN** no board has been read twice
- **THEN** every seeded posting stays open

### Requirement: The published snapshot stays under a size limit

The scheduled scrape SHALL cut the oldest postings from its feed before
publishing when the gzipped file would pass 40 MB, and SHALL leave a feed under
that limit unchanged.

#### Scenario: A feed over the limit
- **WHEN** the gzipped feed would be larger than 40 MB
- **THEN** the oldest postings are dropped until it fits, and the newest are kept

#### Scenario: A feed under the limit
- **WHEN** the gzipped feed is 40 MB or less
- **THEN** every posting is published

### Requirement: The Jobs page shows only the last two weeks

The Jobs page's list, its count, Best match, Home's matches and the filter
counts SHALL show only postings that went up in the last 14 days, dated by the
employer's posting date, or by when the stack first imported the posting when
the employer gives none. A job read by its id (the Tracker, auto apply, one
job's page) SHALL NOT be held to this window.

#### Scenario: An old posting
- **WHEN** a published posting's employer date is 40 days ago
- **THEN** the Jobs page, its count and its recommendations leave it out

#### Scenario: A posting with no date
- **WHEN** a published posting has no employer date and was first imported 3 days ago
- **THEN** the Jobs page shows it

#### Scenario: An old job on the Tracker
- **WHEN** a student's tracked job is older than two weeks
- **THEN** the Tracker and auto apply still read it by its id

### Requirement: Students narrow the window by Date Posted

Date Posted SHALL offer the past 24 hours, 3 days, week and 2 weeks, and the
API SHALL refuse a `posted_within` outside 1 to 14 days. Each choice SHALL
date a posting as the window does, by its employer date, else by when the
stack first imported it, so each choice lists the number of jobs its count
shows.

#### Scenario: Past 24 hours
- **WHEN** a student picks Past 24 Hours
- **THEN** the list shows only postings dated in the last day

#### Scenario: A posting with no date
- **WHEN** a posting has no employer date and was first imported today
- **THEN** Past 24 Hours lists it and counts it

#### Scenario: An older link
- **WHEN** a link asks for `posted_within=30`
- **THEN** the page reads it as no Date Posted filter, and the API answers 422

### Requirement: The scraper keeps only the last two weeks

The scraper SHALL leave out of its feed, and read no page for, a posting
dated more than 14 days before the run: by its employer date, else by when
the scraper first saw it; a posting with neither SHALL count as just found.
It SHALL file a posting it leaves out this way as `filtered_out`. The stack's
board worker SHALL NOT describe or import a posting its board's list dates
before the window.

#### Scenario: A posting from last month
- **WHEN** a board lists a posting dated 30 days before the run
- **THEN** the feed leaves it out, its page is not read, and closings files it as `filtered_out`

#### Scenario: A board that gives no dates
- **WHEN** a board lists a posting with no date that the scraper first saw today
- **THEN** the feed keeps it

### Requirement: A job a student added shows each student their own text
When two or more students add the same link by hand, HireLoop SHALL keep one
job posting for it and SHALL show and use, for each student, the company and
title that student typed, never another student's, everywhere that student
sees or uses the job: the tracker, the Written Answers and Cover Letters
pages, saved answers, AI drafts, Gmail notices, cover letters, possible
connections and company briefs.

#### Scenario: A second student adds the same link
- **WHEN** one student adds a job by link with one company and title, and a second student then adds the same link with their own
- **THEN** the second student's notices, drafts, answers pages, letters and connections name the second student's company and title

#### Scenario: The feed lists the job later
- **WHEN** the feed import starts listing the job a student added
- **THEN** every student sees the feed's company and title

### Requirement: A job's link out is a web address

The web app SHALL make a job's apply address, and a named fact's source, a clickable link only when it is an http or https address with no user name or password in it. Any other value SHALL show without a link.

#### Scenario: A posting whose address is not a web address

- **WHEN** a job's apply address is `javascript:alert(1)` or `data:text/html,hi`
- **THEN** its Apply Now, the job page's posting links and Tailor's Open Application button lead nowhere, and nothing runs when they are pressed

### Requirement: A job card names the posting's site
A job card, the job's page, Home's Top Matches, Auto Apply's lists and the Tracker SHALL name the posting's site: the hiring system a company job board read found it on, else the one its application link's host belongs to (the host itself or a subdomain), else Greenhouse for a `?gh_jid=` link, else "Company Site". A posting found through Simplify or Jobright SHALL name that list first, and any other posting "Company Job Board" first. A posting with no usable link SHALL show no site.

#### Scenario: A hiring system
- **WHEN** a posting's link is on `boards.greenhouse.io`
- **THEN** its card shows "Company Job Board · Greenhouse"

#### Scenario: A hiring system on the company's own domain
- **WHEN** a SuccessFactors company job board lists a posting whose link is on `careers.capgemini.com`
- **THEN** its card shows "Company Job Board · SuccessFactors"

#### Scenario: Found through a list
- **WHEN** a posting from Simplify has a link on `recruiting.paylocity.com`
- **THEN** its card shows "Simplify · Paylocity"

#### Scenario: A company's own careers page
- **WHEN** no company job board lists a posting and HireLoop does not know its link's host
- **THEN** its card shows "Company Job Board · Company Site"

### Requirement: A Workday board is read through the two-week window

The scraper SHALL page a Workday company job board only as far as the two-week window,
and a posting older than the window SHALL NOT be closed as gone from its board.

#### Scenario: A long board

- **WHEN** two pages in a row hold only postings older than 15 days
- **THEN** the read ends there and counts as complete

#### Scenario: A posting ages out

- **WHEN** a Workday posting with no date, or older than the window at the board's last read, is no longer returned
- **THEN** it is left off the Jobs page as any aged-out posting is

### Requirement: Workday refusals are waited out briefly

The scraper SHALL ask a refused Workday request at most five more times, and SHALL
stop asking a Workday data center after 25 refusals with no answer between them, until
its next look at the refused boards. A board it does not read for either reason SHALL
record no failure.

#### Scenario: A random refusal

- **WHEN** Workday answers 429 once and then answers
- **THEN** the board is read

#### Scenario: A site that blocks us

- **WHEN** 25 requests in a row are refused
- **THEN** that data center's boards not yet read are left for a later look or run and record no failure

### Requirement: A board posting keeps its own page's date and places

The stack SHALL store the posting date a board posting's own page states when
it has none, and SHALL fill the posting's location from the places the page states when it has
none. An import that states no date or no location SHALL keep the stored one.

#### Scenario: The list gives no date

- **WHEN** a posting's list states no date and its page does
- **THEN** the posting is dated by the page, and leaves the Jobs page two weeks after that date

#### Scenario: A later read of the board

- **WHEN** the board is imported again and states no date or location for the posting
- **THEN** the stored date, location and location filters are unchanged

#### Scenario: The list names no place

- **WHEN** a posting has no stored location and its page names places
- **THEN** the posting shows them and location filters find it

### Requirement: An import never clears what a page gave

An import of a posting with no description SHALL keep the stored description and
every page fact the import does not state. An import with a description SHALL
replace them, clearing a fact it no longer states.

#### Scenario: A board's list changes

- **WHEN** a board whose list has no descriptions is imported again after its page was read
- **THEN** the posting's description, facts and embedding are unchanged

#### Scenario: Wiped postings are repaired

- **WHEN** an existing install upgrades
- **THEN** its published board postings from the last two weeks with no description have their pages read again

#### Scenario: An older wiped posting

- **WHEN** an existing install upgrades and a wiped posting is older than two weeks
- **THEN** its page is not read

### Requirement: A board list states only real places and past dates

A list location that names only a work style SHALL set the work style and no location. A posting date after now SHALL be treated as no date.

#### Scenario: A list says In-Office

- **WHEN** a list's location is "In-Office" and the page names an office
- **THEN** the posting is on site at that office

#### Scenario: A page states a future date

- **WHEN** a posting's page is dated after now
- **THEN** no date is stored from it

### Requirement: The newest postings' pages are read first

The stack SHALL read posting pages newest posting first.

#### Scenario: More pages wait than one cycle reads

- **WHEN** more postings await their page than a cycle reads
- **THEN** the newest are read in that cycle

### Requirement: A Jobvite title holds no page markup

The scraper SHALL store a Jobvite posting's title and location as text, without
the HTML around them.

#### Scenario: A list-style board

- **WHEN** a Jobvite board's job link holds separate title and location blocks
- **THEN** the title is the title block's text and the location is the location block's

### Requirement: A Jobvite board is read whole

The scraper SHALL read every posting of a Jobvite board, including those behind a
category's search link, whatever its text, and SHALL treat a read that comes up short as
incomplete.

#### Scenario: A category is cut off

- **WHEN** a board page links a category's search pages
- **THEN** every page of that category's postings is read

#### Scenario: The pages come up short

- **WHEN** the pages hold fewer postings than the count they state
- **THEN** the board's read is incomplete and no posting is closed by it

### Requirement: JazzHR and Jobvite places are read where they are stated

The scraper SHALL read a JazzHR posting's location from its board, and a Jobvite
posting's from its board when the board names one place. A Jobvite board gives
no place for a posting listed as "N Locations"; its places are those its own
page states, read for kept postings only: the first place of its JobPosting
data, else the places its details line separates. A Jobvite page without
JobPosting data SHALL give its description from its HTML.

#### Scenario: A Jobvite page without structured data

- **WHEN** a kept Jobvite posting's page has no JobPosting data
- **THEN** its description and the places on its details line are read from the page

### Requirement: A removed board posting closes on unchanged boards too

A board posting that two complete reads in a row did not list SHALL close, whether or
not the board's other postings changed between those reads.

#### Scenario: Removed, then nothing else changes

- **WHEN** a board drops a posting and its next reads list the same remaining postings
- **THEN** the posting closes with reason `gone_from_board`

#### Scenario: Removed posting the title or date rules did not keep

- **WHEN** a board drops a posting it listed but did not keep, and its kept postings stay the same
- **THEN** the posting closes with reason `gone_from_board`

#### Scenario: Moved to a board read once

- **WHEN** a posting leaves one board and another board lists it on that board's first read
- **THEN** it stays open

#### Scenario: Missed by one read

- **WHEN** one read of a board does not list a posting and the next one does
- **THEN** it stays open

#### Scenario: New link under the same id

- **WHEN** a board lists a kept posting under the same id with a new apply link
- **THEN** the read counts as changed and the posting is imported under the new link

#### Scenario: Still listed

- **WHEN** a board lists the same postings read after read
- **THEN** none of them closes

### Requirement: A posting has a job type before its page is read
A board posting whose title names an internship SHALL be stored with the job type internship and the level student, whatever hours its page states. Any other board posting whose type is not stated SHALL be stored as full-time and new grad. An import with no description SHALL NOT replace a stored type with that fallback.

#### Scenario: An internship whose page is not read yet
- **WHEN** a board lists "Software Engineer Intern" with no description
- **THEN** the Jobs page shows it under the Internship filter at once

#### Scenario: An internship that states full-time hours
- **WHEN** the page of "Software Engineer Intern" says the job is full-time
- **THEN** its job type is internship

#### Scenario: A part-time job is listed again
- **WHEN** a page said a posting is part-time and its board, which states no type, is imported again
- **THEN** the posting stays part-time

#### Scenario: Postings stored before
- **WHEN** an existing install upgrades
- **THEN** its open board postings get the type this rule gives them

### Requirement: Only a mass closure is refused
A round SHALL refuse to close removed board postings only when they are more than half of the open scraped postings and there are more than 20 of those. Any smaller share SHALL close.

#### Scenario: A few postings are gone
- **WHEN** two complete reads in a row did not list 3 of 30 open postings
- **THEN** those 3 close and the other 27 stay open

#### Scenario: Most postings are gone
- **WHEN** two complete reads in a row did not list 25 of 30 open postings
- **THEN** none of them closes

### Requirement: Jobs can be filtered by job site
The Jobs page and a company's page SHALL offer one multi-select Job Site filter in All Filters, of Simplify, Jobright, the hiring systems and Company Site, with Select All, kept in the address. It SHALL be a search field with a dropdown list. A job matching any pick SHALL be listed. An unknown value SHALL be refused.

#### Scenario: Picking a list
- **WHEN** the user picks Simplify
- **THEN** the jobs found through Simplify are listed, whatever system they are on

#### Scenario: An unknown value
- **WHEN** `GET /jobs?job_site=monster` is asked
- **THEN** the API answers 422

#### Scenario: A source and a site
- **WHEN** the user picks Simplify and Ashby
- **THEN** jobs found through Simplify and jobs on Ashby are listed

#### Scenario: Every site picked
- **WHEN** the user presses Select All
- **THEN** one line says "All job sites" in place of a pick for each site

### Requirement: A user can turn job sites off
Settings > Job Preferences SHALL list the job sources (Company Job Boards, Simplify and Jobright), all ticked until the user unticks one. A job whose source is unticked SHALL be left out of the Jobs page, its counts, Best Match, Home's matches, job alerts and auto apply's matches. Saved and applied jobs and a job's own page SHALL be unaffected. A Job Site pick on the Jobs page SHALL win over the setting for that view.

#### Scenario: Either one is off
- **WHEN** Simplify is unticked and a job found through Simplify is on Paylocity
- **THEN** the Jobs page leaves it out

#### Scenario: A new hiring system
- **WHEN** a hiring system was hidden before the setting listed sources, or HireLoop learns a new one
- **THEN** its jobs are shown

### Requirement: A choice that hides every job is refused
Unticking every source SHALL be refused.

#### Scenario: Nothing ticked
- **WHEN** the user unticks every source
- **THEN** Save is off and says "Keep at least one job source on."

#### Scenario: Only Simplify ticked
- **WHEN** the user unticks every source but Simplify
- **THEN** the choice saves and only jobs found through Simplify are listed

### Requirement: A list says when sites are hidden
While sources are hidden, the empty Jobs page and a company's page SHALL say so and link to Job Preferences.

#### Scenario: An empty list with sites hidden
- **WHEN** a user with a hidden source sees no jobs
- **THEN** the page says "Jobs from sources you turned off are hidden." with a link to Job Preferences

### Requirement: The public lists are read before the first round
Unless `JOBS_LISTS=0`, the `jobs` service SHALL read Simplify's and Jobright's lists when it starts, before its first board cycle, and again after each round's boards.

#### Scenario: A new install
- **WHEN** the stack starts with an empty database
- **THEN** jobs from the lists show before the first board cycle ends

### Requirement: Every option picked narrows nothing
A filter SHALL list only jobs whose posting states one of its picks. With every option of Workplace, Job Type, Experience Level, Start Date or Job Site picked, that filter SHALL list every job, also those whose posting doesn't state it. Sponsors Visas SHALL list only jobs whose posting says it sponsors.

#### Scenario: Every workplace picked
- **WHEN** the user picks On-Site, Hybrid and Remote and a posting states no workplace
- **THEN** the job is listed

#### Scenario: One workplace picked
- **WHEN** the user picks Remote and a posting states no workplace
- **THEN** the job is not listed

### Requirement: A job card says what is not listed
A job card and a job's page SHALL name each detail the posting doesn't state ("Workplace not listed") in place of an empty space.

#### Scenario: No salary
- **WHEN** a posting states no salary
- **THEN** its card reads "Salary not listed"

### Requirement: Home's matches follow the job preferences
Home's Top Matches and Excellent Matches SHALL count and list only jobs the user's saved Job Preferences keep, by the Jobs page's own filter rules. When none fit, Top Matches SHALL say so and link to Job Preferences.

#### Scenario: Full-time only
- **WHEN** the user's preferences hold only Full-Time
- **THEN** Top Matches lists no internship

### Requirement: Employers' own job lists for Amazon, ByteDance and Intuit

The `jobs` service SHALL read Amazon's student-program postings and the job lists
of ByteDance and Intuit from those employers' own sites, honouring
robots.txt, and keep early-career postings with the employer's own link.

#### Scenario: An Amazon internship
- **WHEN** a round reads Amazon's student programs and finds an internship
- **THEN** the Jobs page lists it with its `amazon.jobs` link

#### Scenario: A site that refuses automated reads
- **WHEN** a board's robots.txt forbids its list
- **THEN** the board is skipped and no request is made for the list

### Requirement: TikTok and ByteDance postings carry their posting date

A TikTok or ByteDance posting SHALL be dated by the creation time its id holds,
and have no date when that time is before 2015 or in the future. A ByteDance
posting's Job Site SHALL be "company", not "TikTok".

#### Scenario: An old posting
- **WHEN** a board read finds a posting whose id says it was created months ago
- **THEN** it is not listed as a job of the last two weeks

#### Scenario: A posting stored without a date
- **WHEN** the database is migrated
- **THEN** each stored undated TikTok or ByteDance posting takes the date from its id

### Requirement: An empty answer closes nothing, and cards carry real titles

An Amazon or TalentBrew read that names no posting SHALL count as incomplete.
Where a list names a posting only by its URL's slug, the stack SHALL store the
title the posting's page gives, and a later list read SHALL NOT replace it.

#### Scenario: A renamed category
- **WHEN** Amazon's search answers no hits
- **THEN** no posting is closed

#### Scenario: A title from the page
- **WHEN** a kept Intuit posting's page has been read
- **THEN** the Jobs page shows the page's title after later reads too

### Requirement: Phenom and BrassRing boards are read whole

The scraper SHALL read company job boards on Phenom and BrassRing through their
public lists, honouring robots.txt, and SHALL link each posting to the
employer's own posting.

#### Scenario: A whole read

- **WHEN** a board's list is read to its count
- **THEN** each posting links to the employer's own page for it

#### Scenario: A short read

- **WHEN** the postings read fall short of the list's count
- **THEN** the board counts as unread and none of its postings close

#### Scenario: A posting edited or re-indexed

- **WHEN** a BrassRing posting is updated, or a Phenom site re-stamps its posted date
- **THEN** the scraper keeps the earliest date it knows for the posting

### Requirement: A Jobright job links to the employer when its board lists it

When every board of the company was read this round, and exactly one posting on
them has the same title, level and term as a Jobright job in the same place, the
job SHALL take that posting's link, title and date and become a board job,
keeping its id. Where another copy of that posting is stored, the two SHALL
become one job. The match SHALL include
postings the early-career filter drops. In any other case the jobright.ai link
SHALL stay. HireLoop SHALL NOT request a jobright.ai page.

#### Scenario: The board lists the job
- **WHEN** a board read finds one posting with the title and city of an open Jobright job
- **THEN** the same job, saved or applied to as before, links to the employer's posting, shows the board's date and closes when the board drops it

#### Scenario: Two postings fit
- **WHEN** the board lists two postings with that title in that city
- **THEN** the job keeps its jobright.ai link

#### Scenario: A board was not read
- **WHEN** a company has two boards and only one was read this round
- **THEN** its Jobright jobs keep their jobright.ai links until both are read in one round

#### Scenario: The board closed it
- **WHEN** a job's board no longer lists it and Jobright still does
- **THEN** the job stays closed

#### Scenario: Two names for one company
- **WHEN** Jobright names a company differently from HireLoop's catalog, and the name and website are a known pair or the names differ only in spaces or punctuation
- **THEN** its Jobright jobs are matched to that company's boards

### Requirement: Two postings are one job by title, place and number

Titles SHALL be compared as words without season, year, length, work style and new-grad
synonyms, and without the posting's own place at the end, and any other differing
word SHALL make two jobs. Two stated lengths that differ SHALL make two jobs. Two stated places
that cannot be one SHALL make two jobs. Two different posting numbers on the
same site SHALL make two jobs, whatever their titles.

#### Scenario: The same job under a slightly different title
- **WHEN** Jobright lists "Software Engineer New Grad (Onsite)" and Simplify lists "Software Engineer New Grad" at the same company and place
- **THEN** only Simplify's job is listed

#### Scenario: A word that names another job
- **WHEN** Jobright lists "Software Engineer (Starship)" and a board lists "Software Engineer (Starshield)"
- **THEN** they are two jobs

#### Scenario: Two numbers on one site
- **WHEN** Simplify links "Research Intern" and a board links "Summer Research Intern" at one company, on the same site under two posting numbers
- **THEN** both are listed

#### Scenario: The same title in another city
- **WHEN** Jobright lists a job in Plano, TX and Simplify lists the same title at the same company in Austin, TX
- **THEN** both are listed

#### Scenario: The city in the title
- **WHEN** Jobright lists "2027 New Grad / AI Software Engineer (NY)" in New York and Simplify lists "AI Software Engineer New Grad" at the same company in New York
- **THEN** only Simplify's job is listed

#### Scenario: Two lengths
- **WHEN** one company lists "Business Analyst Intern - 4 Months" and "Business Analyst Intern - 8 Months"
- **THEN** they are two jobs

### Requirement: An employer link needs a certain match

For a Jobright job to take a board posting's link, the place SHALL be readable on
both sides, or both remote; a job that says only "Remote" is a US one, so it
SHALL NOT match a posting that is remote abroad. A posting put up after Jobright first had the job
SHALL NOT match. Where a board is read only through the two-week window
(Workday), a job first added more than 11 days ago or a posting with no date SHALL
NOT match.

#### Scenario: A place that cannot be read
- **WHEN** the one posting with that title names its place "Marymount Hospital"
- **THEN** the job keeps its jobright.ai link

#### Scenario: Older than a Workday read reaches
- **WHEN** a Jobright job was first added 20 days ago and its company's Workday board shows one newer posting with that title and city
- **THEN** the job keeps its jobright.ai link

### Requirement: Jobright jobs show their true date

A Jobright job SHALL be dated by the time its id holds when that is earlier than
the day Jobright lists. A time before 2023 or in the future SHALL be ignored.

#### Scenario: An old job listed again
- **WHEN** Jobright lists a job as posted today and its id is from June 2025
- **THEN** the job is dated June 2025 and is not on the two-week Jobs page

### Requirement: Jobright's copies of one job are one job

Jobright postings of one company with the same title, level, term and place that
no board or Simplify posting matches SHALL become one job, dated by its first
listing. Another city SHALL be another job. A copy a user saved, applied to,
queued or made a document for SHALL be the one kept. When exactly one other list
or board posting is that job and no user works with it, the user's job SHALL take
its link, keep its id and close the other copy. Otherwise it SHALL NOT close for
another copy.

#### Scenario: One job listed three times
- **WHEN** Jobright lists the same title at one company in one city under three links
- **THEN** the Jobs page shows one job

#### Scenario: The user saved a copy
- **WHEN** a user saved one of three open copies
- **THEN** the saved copy stays open and the other two close

#### Scenario: The employer's board has a job the user saved from a list
- **WHEN** a user saved a Jobright job and Simplify or the company's board lists the same job
- **THEN** the user's saved job opens the employer's link, and the job is listed once

#### Scenario: Two postings fit
- **WHEN** two postings could be the user's saved Jobright job
- **THEN** every copy stays open

### Requirement: Two applications to one job become one

When people work with two copies of one job, all SHALL move to the employer's copy,
and a person on both SHALL keep one application. It SHALL keep the further stage,
both copies' notes and events, and what each has alone. Both copies SHALL need a
readable place that agrees and dates within 30 days, and only one posting may fit.
An application being filled SHALL wait, unless the other was already sent.

#### Scenario: Applied to both
- **WHEN** a person applied to Jobright's and Simplify's copy of a job
- **THEN** the Tracker shows one application, with the employer's link

#### Scenario: Both went out with saved answers
- **WHEN** both applications hold the answers they sent
- **THEN** the answers of the kept application stay, and both sent resumes stay

#### Scenario: Two teams
- **WHEN** a person applied to "Software Engineering (Identity & Risk)" and "Software Engineering (Consumer & Marketing)" at one company
- **THEN** both applications stay

### Requirement: The daily digest follows the job preferences
The daily digest, in the bell and by email, SHALL list only jobs the user's saved Job Preferences keep, by the Jobs page's own filter rules. When none fit, no digest SHALL be sent that day.

#### Scenario: Full-time only
- **WHEN** the user's preferences hold only Full-Time
- **THEN** the digest lists no internship

#### Scenario: Nothing fits
- **WHEN** no match fits the user's preferences
- **THEN** no notification and no email is sent

### Requirement: robots.txt is matched as RFC 9309 says

The scraper SHALL obey every group of a robots.txt that names its product token, or the `*` groups when none does. The longest matching rule SHALL win, with `Allow` winning a tie. `*` SHALL match any run of characters and a trailing `$` the end of the path. `/robots.txt` SHALL always be allowed.

#### Scenario: A wildcard Disallow

- **WHEN** a robots.txt disallows `/*/jobs` and a board's list is at `/acme/jobs`
- **THEN** the board is skipped with reason "robots.txt"

#### Scenario: A longer Allow after Disallow of everything

- **WHEN** a robots.txt has `Disallow: /` then `Allow: /jobs`
- **THEN** a list under `/jobs` is read and other paths are not

### Requirement: Stored slug titles are replaced by the page's title

The stack SHALL read once more the page of each open iCIMS posting of the last
two weeks whose stored title is all lower case, and take the page's title. Role
tags SHALL come from the stored title. A page read that gives no description
SHALL keep the stored description and facts, and SHALL keep or replace a
posting's pay as a whole.

#### Scenario: A card that shows a slug
- **WHEN** the database is migrated and the next round reads the posting's page
- **THEN** the card shows the page's title, and its role tags follow that title

#### Scenario: A page with a lowercase title
- **WHEN** the page itself states an all-lowercase title
- **THEN** it is stored and the page is not read again

#### Scenario: A page that no longer describes the job
- **WHEN** the read page gives no description
- **THEN** the stored description and facts stay

### Requirement: A town is read in the US state or country written after it
A posting's location that names the USA SHALL NOT be read as a city outside the US, unless that city has a million people or more and the location also names another US city. A US state written after a town the data knows only abroad SHALL place the town in that state, unless that town has a million people or more. Places joined with "; " SHALL each be read on their own.

#### Scenario: A US town named like a city abroad
- **WHEN** a posting's location is "Liverpool, New York, USA"
- **THEN** location filters find it under New York only

#### Scenario: The city abroad
- **WHEN** a posting's location is "Liverpool, UK" or "Liverpool"
- **THEN** it is filed outside the US

#### Scenario: A list of places
- **WHEN** a posting's location is "London; New York, NY", "London, New York" or "London, New York, USA"
- **THEN** it is filed both outside the US and under New York

### Requirement: The job page says when a job was listed again
When a job's posting date from one source moves forward by more than 7 days, or Jobright lists a copy of the job more than 7 days newer than its first, the import SHALL keep the job's first date and its newest. The job's page SHALL then show both. The first date SHALL never move. A date that changes because another source took the job over, or that a site changes on every edit, SHALL NOT count.

#### Scenario: A job put up again
- **WHEN** an employer's board dated a job Nov 12 and later dates the same posting Dec 20
- **THEN** its page says "First listed Nov 12, listed again Dec 20"

#### Scenario: One known date
- **WHEN** a job has had one date only, or its date moved by a few days
- **THEN** its page shows no such note

### Requirement: English postings only

HireLoop SHALL leave out a posting whose title is not in English, from the public lists
and from company job boards.

#### Scenario: A title in another language
- **WHEN** a list or a board names a posting titled "Préposé au service à la clientèle"
- **THEN** it is not added

#### Scenario: An English title with a foreign name
- **WHEN** a board names a posting titled "Brand Manager Intern - Nestlé Waters"
- **THEN** it is kept

### Requirement: Admins see how many jobs each public list gave

Scrape Health SHALL show, for Simplify and for Jobright, the number of open
jobs whose `source` names that list. A list with no open job SHALL show 0. A
job that belongs to a company's board SHALL NOT be counted for a list.

#### Scenario: Open list jobs
- **WHEN** Simplify gave two open jobs and one closed job, and Jobright gave none
- **THEN** Scrape Health shows 2 open jobs for Simplify and 0 for Jobright

#### Scenario: A board also has the job
- **WHEN** a board read finds a job a list also names
- **THEN** the job is not in that list's count

### Requirement: A round that finds the scraping lock taken is tried again soon

When a scraping round does nothing because another round holds the lock, the
jobs service SHALL try again after five minutes, without waiting for its usual
interval.

#### Scenario: A deploy stopped a round
- **WHEN** the service restarts while the stopped round's lock is still held
- **THEN** it tries every five minutes and reads boards once the lock runs out

### Requirement: Rippling boards are read from Rippling's open board API

The scraper SHALL read a Rippling company job board and its postings from
`api.rippling.com`, and SHALL NOT request the address on `ats.rippling.com`
that answers behind a bot check. A posting's apply link SHALL stay the careers
page on `ats.rippling.com`. A board SHALL count as read only when every row it
reports was returned on one page.

#### Scenario: A board is read
- **WHEN** a board round reads a Rippling board
- **THEN** its postings are listed with their `ats.rippling.com` apply links

#### Scenario: Not a whole list
- **WHEN** an answer has no list or no count of rows, or fewer rows arrive than the board reports
- **THEN** the board counts as unread and none of its postings close

### Requirement: US jobs only

HireLoop SHALL leave out a posting whose every place is outside the US, from the public lists, the company job boards and the snapshot, and SHALL close stored ones in the next round. A posting with a US place, or with no place it can read, SHALL stay. A posting a user saved, applied to or made a document for SHALL stay open, and a posting a user added by link SHALL NOT be touched.

#### Scenario: A job abroad
- **WHEN** a board lists a job in "Toronto, ON, Canada"
- **THEN** it is not on the Jobs page

#### Scenario: A job in several countries
- **WHEN** a job's location is "London; New York, NY"
- **THEN** it is on the Jobs page

#### Scenario: A remote job that names no country
- **WHEN** a job's location is "Remote"
- **THEN** it is on the Jobs page

#### Scenario: A stored job abroad that a user saved
- **WHEN** a round runs after a user saved a job in "London, UK"
- **THEN** the job stays open

### Requirement: A state code is never read as a city

A two-letter US state code after a town SHALL place the town in that state, and a location that names the US SHALL NOT be read as a foreign region of the same name.

#### Scenario: A code that is also a city's name
- **WHEN** a posting's location is "Mechanicsburg, PA, United States"
- **THEN** it is filed under Pennsylvania

#### Scenario: A town named like a foreign region
- **WHEN** a posting's location is "Cairo, GA, United States"
- **THEN** it is filed under Georgia

### Requirement: A job shows the description its employer publishes

HireLoop SHALL store the description of every open job from a board it can read, also when the job was kept because a public list named it. A round SHALL log how many pages of each hiring system gave no description.

#### Scenario: A job Jobright named
- **WHEN** Jobright names a job that is on its employer's Ashby, Lever or TikTok board under a title the board read drops
- **THEN** a later round reads that board's list and stores the job's description

#### Scenario: A SuccessFactors page with a language mark
- **WHEN** the description's tag also names its language
- **THEN** the description is stored

#### Scenario: A JazzHR page with no job data block
- **WHEN** the page shows the description but carries no JobPosting data
- **THEN** the description is read from the page

#### Scenario: Pages that stop giving a description
- **WHEN** pages of a hiring system are read and hold no description HireLoop can find
- **THEN** the log names the system and the number of pages

### Requirement: Each round adds the snapshot's Workday jobs

Each round SHALL add the newest snapshot's Workday and iCIMS jobs posted in the last two weeks that the stack does not hold, before it reads the public lists. A job the stack holds under the same link or posting number, open or closed, SHALL be left as it is. `JOBS_SNAPSHOT=0` or an empty `JOBS_SNAPSHOT_URL` SHALL turn this off.

#### Scenario: A job the stack could not reach
- **WHEN** the snapshot holds a recent US Workday or iCIMS job the stack has never seen
- **THEN** the round adds it to the Jobs page

#### Scenario: A job the stack closed
- **WHEN** the snapshot holds a Workday job the stack has closed
- **THEN** the job stays closed

#### Scenario: The same posting under another link
- **WHEN** Simplify's copy of a job is stored and the snapshot holds the same posting number on the same site under another link
- **THEN** no second job is added

#### Scenario: A job Jobright already listed
- **WHEN** the round adds a job whose company, title and place match an open Jobright job that no user works with
- **THEN** the same round closes Jobright's copy

#### Scenario: Turned off
- **WHEN** `JOBS_SNAPSHOT` is `0`
- **THEN** no snapshot is downloaded

### Requirement: Refused boards are asked again in the same round
When a hiring system refuses a board, the server's scraper SHALL ask that board again in the same round after a pause of a few minutes, at most three more times, and only within the time a round gives that hiring system. It SHALL send the same plain request each time and SHALL never go around the refusal.

#### Scenario: A short spell of refusals
- **WHEN** Workday refuses a board and answers it three minutes later
- **THEN** the board is read in that round and is not counted as left for the next one

#### Scenario: Workday keeps refusing
- **WHEN** a board refuses every time it is asked
- **THEN** it is left for the next round with no failure recorded

### Requirement: An Eightfold form is matched to its posting
HireLoop SHALL treat two Eightfold addresses as one job when their host and job id are the same, whether the id is in the path (`/careers/job/<id>`) or the query (`/careers/apply?pid=<id>`, `/careers?pid=<id>`). This applies to saving or tracking a job by its link, the resume and ATS score lookup, and the import of scraped jobs. An address that names another id or host SHALL NOT match.

#### Scenario: The applicant submits the form of a listed job
- **WHEN** a job is listed at `https://acme.eightfold.ai/careers/job/996478597866` and the applicant submits `https://acme.eightfold.ai/careers/apply?pid=996478597866`
- **THEN** the listed job is tracked, and no second job is added

#### Scenario: The same id at another company
- **WHEN** the form is on `https://other.eightfold.ai` with the same id
- **THEN** it is not the listed job

### Requirement: A home computer can add Workday and iCIMS jobs

A person with push access SHALL be able to read the Workday and iCIMS boards from their own computer, at the usual pace and within robots.txt, and send the jobs to GitHub with one command. The next snapshot SHALL include the recent ones it lacks.

#### Scenario: Jobs read at home
- **WHEN** a person runs the command and it finds recent Workday jobs the snapshot lacks
- **THEN** the next Scrape jobs run adds them to the snapshot

#### Scenario: A file that cannot be read
- **WHEN** the file sent from home is broken
- **THEN** the snapshot is published without it

### Requirement: The home run leaves out boards it just read

The command that reads Workday and iCIMS from a home computer SHALL leave out every board that computer read whole in the last 12 hours, and SHALL still send the jobs it found there.

#### Scenario: Two runs in a row
- **WHEN** a person runs the command again an hour after a run that read a board whole
- **THEN** that board is not asked again, and its jobs are still in what is sent

### Requirement: A list posting gets its description from its own page

After the lists, each round SHALL read the page of up to 300 open list postings from
the last two weeks that have no description, when the link names one posting on a
hiring system the scraper reads. It SHALL honour robots.txt and stop asking a hiring
system that keeps refusing. It SHALL NOT open a Jobright link. The list's title, job
type, level and start term SHALL stay.

#### Scenario: The page can be read
- **WHEN** a list posting on Greenhouse has no description
- **THEN** the round fills in its description and the facts its page states

#### Scenario: The page is refused
- **WHEN** the hiring system refuses the request or robots.txt disallows it
- **THEN** the posting stays listed with the list's facts

### Requirement: A full posting replaces a list's bare copy

A snapshot posting SHALL be added when the only job held for it is a list's posting
with no description, and the lists step SHALL then close the list's copy.

#### Scenario: A home computer read the board
- **WHEN** the snapshot holds a Workday posting that a list added with no description
- **THEN** the full posting is listed and the list's copy closes with reason `replaced`

### Requirement: A list's job states only a level its words state

A full-time job from CareerKernel's list SHALL be marked `new_grad` or `experienced` from its title, or, when the title states no level, from its description: one year of experience or less is new grad, two or more is experienced. A job whose title and description state no level SHALL have none, and SHALL appear under neither Experience Level option.

#### Scenario: A senior job
- **WHEN** CareerKernel's full-time list names "Registered Nurse 2" or "Senior Analyst"
- **THEN** the job is marked experienced

#### Scenario: A graduate job
- **WHEN** CareerKernel's full-time list names "Process Engineer - Graduate Program"
- **THEN** the job is marked new grad

#### Scenario: Only the description states it
- **WHEN** the title is "Data Analyst" and its description asks for 5 years of experience
- **THEN** the job is marked experienced once its page is read

#### Scenario: Nothing states it
- **WHEN** neither the title nor the description states a level
- **THEN** the job has no level

### Requirement: A job CareerKernel drops for its age stays open

CareerKernel's lists hold 14 days of jobs. A job they stop naming SHALL close as gone only when it was posted fewer than 11 days ago or more than 120 days ago.

#### Scenario: Two weeks pass
- **WHEN** CareerKernel stops naming a job posted 14 days ago
- **THEN** the job stays open

#### Scenario: Taken down early
- **WHEN** CareerKernel stops naming a job posted 3 days ago
- **THEN** the job closes

### Requirement: Lists that ask for credit get it

The page of a job from CareerKernel's or coawp's list SHALL link to that list's website and to its CC BY 4.0 license.

#### Scenario: A CareerKernel job
- **WHEN** a person opens a job whose `source` is `careerkernel`
- **THEN** the page names CareerKernel with a link to careerkernel.io and a link to the license

### Requirement: Employer links switch during the round

A stored Jobright job SHALL take its employer's link as soon as its company's boards
are read and stored, without waiting for the round to end.

#### Scenario: The round stops early
- **WHEN** a company's boards were all read and stored, and an update of the site stops the round after that
- **THEN** that company's jobs already link to the employer and keep those links

### Requirement: The Jobs page opens in the order the person set
All Filters on the Jobs page SHALL offer a Default Sort of Best Match or Newest, Best Match until changed. The Jobs page SHALL open in that order, on that browser, whenever its address names no order. Clearing the filters SHALL NOT change it, and an order picked in the Sort menu SHALL last for that visit only.

#### Scenario: Newest is set
- **WHEN** the person picks Newest under Default Sort and presses Show Jobs
- **THEN** the list is drawn newest first at once, and the next visit from the sidebar opens newest first with the saved filters

#### Scenario: The panel is closed without applying
- **WHEN** the person picks another order and closes All Filters
- **THEN** the default order stays as it was

### Requirement: A posting number is the hiring system's own

The posting number in a link SHALL be read where that hiring system puts it, never
from a company's id, a street address or a title. A link that names only the
company SHALL have no number, and its title, company and place SHALL decide. One
list's own repeats of a job SHALL be one job.

#### Scenario: Two jobs of one ADP company
- **WHEN** two links share ADP's `cid` and name two `jobId`s
- **THEN** both jobs are listed

#### Scenario: One Workday posting listed twice
- **WHEN** two links on one company's Workday site end in `_R-125692` and `_R-125692-1`
- **THEN** one job is listed

### Requirement: Filters can be saved under a name
The Jobs page SHALL let a signed-in applicant save the filters in use under a name of up to 60 characters, switch to a saved search from the filter row, and delete one with Undo. Saving under a name already used SHALL replace that search. An applicant SHALL keep at most 30 and SHALL see only their own. A saved value the page no longer offers SHALL be left out.

#### Scenario: Save and switch
- **WHEN** the applicant saves New York and Software Engineer as "NYC SWE", clears the filters and picks "NYC SWE"
- **THEN** the list is filtered by New York and Software Engineer again

#### Scenario: Deleted by mistake
- **WHEN** the applicant deletes a saved search and presses Undo
- **THEN** the search is back in the list

### Requirement: AI training gigs are hidden unless asked for
Every list of jobs SHALL leave out AI training gigs: postings whose title names AI training, rating or evaluating tasks, and every posting by Prolific. This covers the Jobs page, its count, Best Match, Home's matches, similar jobs, job alerts and auto apply's matches. All Filters SHALL offer Show AI Training Gigs, off by default and kept in the address. Saved and applied jobs, a job's own page and a company's own page SHALL be unaffected.

#### Scenario: The default
- **WHEN** a list carries "AI Trainer - Bosnian" and the user opens the Jobs page
- **THEN** the posting is not listed or counted

#### Scenario: Showing them
- **WHEN** the user turns Show AI Training Gigs on
- **THEN** the posting is listed and counted

#### Scenario: A real job with a similar title
- **WHEN** a posting is titled "Software Engineer - AI Training" or "Data Collection Operator - Optimus"
- **THEN** the Jobs page lists it

#### Scenario: A saved gig
- **WHEN** the user saved an AI training gig
- **THEN** it stays on their Tracker and its page opens

### Requirement: DirectApply careers sites are read from their sitemap

The scraper SHALL read an employer's DirectApply careers site from its sitemap,
honouring robots.txt, and SHALL link each posting to the employer's own page.
A sitemap that names no posting SHALL count as an incomplete read. The posting's
page SHALL give its title, date, places and description.

#### Scenario: A brand of the employer
- **WHEN** Jobright lists a DISH TV job, and one EchoStar posting has the same title and place
- **THEN** the job opens EchoStar's own posting instead of jobright.ai

#### Scenario: Two postings fit
- **WHEN** two EchoStar postings have the job's title and place
- **THEN** the job keeps its jobright.ai link

#### Scenario: One title in many towns
- **WHEN** several postings with the job's title are in its state, and exactly one names its town
- **THEN** the job opens that posting

#### Scenario: Only another town's posting is left
- **WHEN** the one posting with the job's title in its state names another town
- **THEN** the job keeps its jobright.ai link

#### Scenario: A sitemap with no jobs
- **WHEN** the sitemap answers and names no posting
- **THEN** the board counts as unread and none of its postings close

### Requirement: Companies that share a name match only their own boards

A Jobright job SHALL be matched only to its own company's boards when another
company in the catalog has the same name, or one that differs only in a word like
"Group" or "Corp". The job's company name or website SHALL decide which company it is.

#### Scenario: Names that differ in one legal word
- **WHEN** Jobright lists a job at Brunswick Corporation, and the catalog holds boards of Brunswick and of Brunswick Group
- **THEN** the job can take a link only from Brunswick's board

#### Scenario: The same name with two websites
- **WHEN** Jobright lists a job at "RoadRunner" with the website roadrunnerwm.com
- **THEN** the job can take a link only from RoadRunner Recycling's board

### Requirement: The catalog decides which boards are read

A round SHALL read only boards the catalog names. A board the catalog dropped
SHALL NOT be read again, and SHALL NOT hold back employer links for its company's other boards.

#### Scenario: A board leaves the catalog
- **WHEN** a stack has stored a board and an update drops it from the catalog
- **THEN** the next round does not read it

#### Scenario: A company name is corrected
- **WHEN** an update corrects a board's company name and the board's list has not changed
- **THEN** the board's jobs show the corrected name after its next read

### Requirement: An unread board says why

The scraper SHALL report a board whose site cannot be reached as "unreachable" and one whose robots.txt forbids the read as "robots.txt". Neither SHALL be read.

#### Scenario: A hiring system is offline

- **WHEN** an iCIMS board's host has no address
- **THEN** the board is reported as "unreachable", not as forbidden by robots.txt

#### Scenario: The site says no

- **WHEN** a careers site's robots.txt disallows its list
- **THEN** the board is reported as "robots.txt"

### Requirement: A refused robots.txt gives no permission

A robots.txt answered with 429 SHALL NOT count as having no rules. Workday's SHALL be asked for again as any refused Workday request is, and a board whose robots.txt stays refused SHALL be left for a later try with no failure recorded.

#### Scenario: Refused, then answered

- **WHEN** Workday refuses a site's robots.txt twice and then gives one that disallows the site
- **THEN** the board is not read

#### Scenario: Refused every time

- **WHEN** Workday refuses a site's robots.txt six times
- **THEN** the board is left for a later try

### Requirement: A Workday list close to its count is whole

A Workday read that reaches the end of the list SHALL count as whole when its distinct postings are within 1 in 500 of the count Workday gave, and SHALL count as no read otherwise.

#### Scenario: Two short of two thousand

- **WHEN** a board counts 2,074 postings and lists 2,072
- **THEN** the board is read

#### Scenario: A small board that does not add up

- **WHEN** a board counts 4 postings and lists 3
- **THEN** it counts as no read

### Requirement: Admins see why boards are not read

Scrape Health SHALL count a hiring system's board as read only when it was read at least once and its newest answer is neither "no such board" nor a robots.txt that forbids the read. It SHALL show how many of the other boards each cause accounts for.

#### Scenario: A board that is gone

- **WHEN** a board's newest answer is "no such board"
- **THEN** it is not counted as read and shows as gone

#### Scenario: A read board that fails once

- **WHEN** a board was read before and its newest read timed out
- **THEN** it still counts as read

### Requirement: A Workday company with a hyphen in its address is read

The scraper SHALL read a Workday board whose host name holds a hyphen by the tenant's own
name, which holds an underscore in its place.

#### Scenario: Sallie Mae's board

- **WHEN** the scraper reads `sallie-mae.wd5/careers`
- **THEN** it asks for the postings of the tenant `sallie_mae`, and the postings' links keep the host `sallie-mae.wd5.myworkdayjobs.com`

### Requirement: A board that moved is replaced only with proof

A row of the board catalog SHALL be replaced by a new address only when the new board is
shown to be that company's and its robots.txt allows it to be read. The old row SHALL be
marked rejected, so that discovery does not propose it again.

#### Scenario: The company moved to a site that asks bots to stay out

- **WHEN** a company's new board is known but its robots.txt disallows it
- **THEN** the new board is not added

### Requirement: Internships pushed off Jobright's short lists are kept
Each of Jobright's internship lists names only its newest 100 jobs. Each `jobs` round SHALL also read the versions of those lists published since the last round, and two weeks of them while few are stored. An internship SHALL NOT close because newer ones pushed it off its list. A version that cannot be read SHALL NOT stop the round or close a job.

#### Scenario: A busy field between two rounds
- **WHEN** the engineering list adds 150 internships between two rounds
- **THEN** the Jobs page lists all 150 after the next round

#### Scenario: Pushed off the list
- **WHEN** a stored internship is no longer among its list's newest 100
- **THEN** it stays open

#### Scenario: A version cannot be read
- **WHEN** GitHub refuses one past version
- **THEN** the jobs of the other versions are added and no job closes for it

### Requirement: A SuccessFactors site is read whichever way it draws its list
The scraper SHALL read a SuccessFactors careers site's postings from table rows and from tiles. It SHALL treat a search page that states no count as an empty board only when the page says it has no results.

#### Scenario: A site that draws tiles
- **WHEN** a site's search page shows "Showing 1 to 25 of 28 Jobs" above tiles
- **THEN** all 28 postings are read, across both pages

#### Scenario: A site that lists by script
- **WHEN** a search page states no count and does not say it has no results
- **THEN** the read fails with a reason, and no posting of that board closes

#### Scenario: A tile with no place
- **WHEN** a tile names no place and the posting's own page does
- **THEN** the job takes the place from its own page

### Requirement: A job its employer closed is closed
Each round SHALL ask a share of the open jobs' own pages whether they closed, tracked jobs first, following robots.txt and never opening a private address. Only a clear answer SHALL close a job: not found, a hiring system's marked error page, or absence from Dover's list of open jobs. A public list SHALL NOT open such a job again; its own page or its board SHALL. `JOBS_CLOSED_CHECK=0` SHALL turn this off.

#### Scenario: A list names a closed job
- **WHEN** a list still names a job whose page answers "not found"
- **THEN** the job closes and the next list read leaves it closed

#### Scenario: A site refuses or is down
- **WHEN** a job's site answers with a refusal or an error, or calls most of its jobs closed
- **THEN** no job on it closes

#### Scenario: The page is back
- **WHEN** a job closed this way has its page again at a later check
- **THEN** the job is open again

### Requirement: A small round runs every hour between full rounds

Unless `JOBS_HOURLY=0`, the `jobs` service SHALL run a small round every hour
while the next full round is more than an hour away. It SHALL read the public
lists first (unless `JOBS_LISTS=0`), then only the company boards with a kept
posting dated, or with no date first imported, in the last three days. It SHALL
read hiring systems with a cap on their reading time last, and Workday after
them. It SHALL leave out boards resting after failures. Full rounds SHALL stay
`JOBS_REFRESH_HOURS` apart.

#### Scenario: A busy board gets a new job
- **WHEN** a board with a kept posting from yesterday lists a new one an hour after a full round
- **THEN** the small round adds it to the Jobs page

#### Scenario: A quiet board
- **WHEN** a board's newest kept posting is a week old
- **THEN** the small round does not read it

#### Scenario: Slow hiring systems wait
- **WHEN** Greenhouse, Oracle and Workday boards are all due in a small round
- **THEN** the Greenhouse boards are read first and the Workday boards last

#### Scenario: Turned off
- **WHEN** `JOBS_HOURLY` is `0`
- **THEN** only full rounds run

#### Scenario: One round only
- **WHEN** `JOBS_REFRESH_HOURS` is `0`
- **THEN** no small round runs

### Requirement: A small round adds only postings HireLoop does not hold

A small round SHALL NOT import a posting whose apply link is already stored,
open or closed. The next full round SHALL update it. A stored Jobright job
whose employer posting is found SHALL still move to the employer's link.

#### Scenario: A board lists one new posting and one stored
- **WHEN** a small round reads a board that lists both
- **THEN** it adds the new posting and leaves the stored one as it was

### Requirement: A small round never brings a board job's closing forward

A small round SHALL NOT count as a complete read of a board, a failed read or a
"no such board" answer, and SHALL NOT change when a board rests. It SHALL NOT
close a posting because a board no longer lists it. A posting it sees SHALL
count as seen. A public list read whole SHALL close its own postings in a small
round as in a full one.

#### Scenario: An outage between two full rounds
- **WHEN** a board answers empty to two small rounds and to the full round after them
- **THEN** its jobs stay open

#### Scenario: The next full round misses it too
- **WHEN** a second full round in a row also finds the board without a job no round has seen since
- **THEN** the job closes as `gone_from_board`

#### Scenario: A board fails every small round
- **WHEN** a board fails to load in three small rounds
- **THEN** it does not rest, and the next full round reads it

### Requirement: Admins see one message about the boards small rounds could not read

A small round SHALL ask the boards that refused once more after the others,
within their hiring system's reading time. Scrape Health SHALL show one
message with the number of boards whose newest read, in the last day, is a small
round that could not read them, by hiring system and reason. These reads SHALL
NOT appear in the page's other failure counts.

#### Scenario: A refused board answers the second time
- **WHEN** a Workday board refuses a small round and answers when asked again at its end
- **THEN** its new jobs are added and the message does not count it

#### Scenario: Workday refuses
- **WHEN** 36 Workday boards refuse a small round and 5 Oracle boards run out of time
- **THEN** Scrape Health shows one message naming 41 boards: Workday 36 (refused) and Oracle 5 (out of time)

#### Scenario: The boards are read again
- **WHEN** a later round reads all of them
- **THEN** the message is gone

### Requirement: Level-one and graduates titles are entry level
The scraper SHALL keep a posting whose title says "graduates" as new grad. It SHALL keep a level-one title ("Software Engineer I", "Software Engineer 1") as new grad unless its description asks for more than one year of experience. A senior or manager title SHALL still be left out.

#### Scenario: A graduates title
- **WHEN** a board lists "Software Engineer - December 2026 Graduates"
- **THEN** the job is kept as new grad

#### Scenario: A level-one title that asks for years
- **WHEN** a board lists "Software Engineer I" and its description asks for 3 or more years
- **THEN** the job is not kept

### Requirement: Copies of one employer posting are one job

When a company's boards were all read, every stored job that names one posting on
them, by posting number, link or the Jobright match, SHALL become one job,
whatever its title. Jobs that name two postings SHALL never be joined.

#### Scenario: A list left words out of the title
- **WHEN** a person's submit is on Simplify's "Software Engineer" and their In Progress application is on Jobright's "Software Engineer - December 2026 Graduates", and both are one posting on the company's board
- **THEN** the Tracker shows one Applied application, with the employer's link and title

#### Scenario: Two jobs at one company
- **WHEN** the board lists "Software Engineer - December 2026 Graduates" and "Software Engineer" as two postings
- **THEN** applying to one never marks the other

### Requirement: A merged copy keeps what people did with it

The board's own job SHALL be kept, else one a user works with. Each copy a user
works with or added by hand, and each Jobright copy, SHALL be merged into it with
its applications and documents, and an admin SHALL be able to restore it. A copy
someone started filling within the last hour SHALL wait, and a pair an admin kept
apart SHALL stay apart.

#### Scenario: A job added by hand
- **WHEN** a person added the job from the employer's form and also has Jobright's copy
- **THEN** one application stays on one job

#### Scenario: Still being filled
- **WHEN** a copy's application was started within the last hour
- **THEN** it stays until a later round

#### Scenario: An admin closed the posting
- **WHEN** an admin closed a copy that holds the posting
- **THEN** no other copy takes its link

### Requirement: A list job takes the employer's title

A kept list job SHALL take the posting's link, form link, title and date and
become a board job, keeping its id, when the posting's title states something
the stored one lacks (a word, level, year, season or length). It SHALL NOT do
so for its title when the posting's leaves out a level, year, season or length
the stored one states, or only swaps words while other postings on the board
share its title. An internship SHALL keep its title when the posting's does not
say intern or co-op.

#### Scenario: A shortened title
- **WHEN** Simplify lists "Software Engineer" for a posting titled "Software Engineer - December 2026 Graduates"
- **THEN** the same job shows the full title and closes when the board drops it

#### Scenario: A title that says as much
- **WHEN** Simplify lists "Software Engineer, New Grad" for a posting titled "Software Engineer"
- **THEN** the job keeps its title

#### Scenario: A title that adds the level and year
- **WHEN** Simplify lists "Software Engineer" for a posting titled "Software Engineer, New Grad 2027"
- **THEN** the job takes the posting's title

#### Scenario: A posting title that leaves out the term
- **WHEN** Simplify lists "Software Engineer Intern - Summer 2027" for a posting titled "Software Engineer Intern"
- **THEN** the job keeps its title

#### Scenario: One title for several postings
- **WHEN** the board titles two postings "PhD R&D Intern" and a list calls them "PhD Localization Research Intern" and "PhD Reconstruction Research Intern"
- **THEN** both jobs keep the list's titles
