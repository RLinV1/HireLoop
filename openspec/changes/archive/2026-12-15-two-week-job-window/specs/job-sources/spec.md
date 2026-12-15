## ADDED Requirements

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
API SHALL refuse a `posted_within` outside 1 to 14 days.

#### Scenario: Past 24 hours
- **WHEN** a student picks Past 24 Hours
- **THEN** the list shows only postings dated in the last day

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

## MODIFIED Requirements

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
