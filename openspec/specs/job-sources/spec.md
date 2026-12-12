# job-sources Specification

## Purpose

Where the Jobs page's postings come from besides company job boards: Simplify's and Jobright's public GitHub lists of software postings, read by the stack's `jobs` service (`backend/app/scraper/lists.py`).

## Requirements

### Requirement: Postings from Simplify's and Jobright's public lists

Each `jobs` round SHALL, after the board cycle and unless `JOBS_LISTS=0`, read
Simplify's and Jobright's public GitHub lists of software postings and add each
posting as a job whose `source` names the list.

#### Scenario: A posting only a list names
- **WHEN** Simplify's list names an active Software posting from the last 120 days that no board read found
- **THEN** the Jobs page lists it with Simplify's apply link and `source` `simplify`

#### Scenario: Turned off
- **WHEN** `JOBS_LISTS` is `0`
- **THEN** the round reads no list and adds no list posting

### Requirement: A board's own posting wins

A list posting SHALL NOT be added when a board-read job has the same link, the
same posting number on the same site, or the same company and title. A Jobright
posting SHALL NOT be added when Simplify lists the same company and title.

#### Scenario: Same posting behind another link shape
- **WHEN** Simplify lists `jobs.ashbyhq.com/acme/<id>/application` and a board read found `jobs.ashbyhq.com/acme/<id>`
- **THEN** only the board's job is listed

#### Scenario: A board finds a list posting later
- **WHEN** a board read finds a posting a list added earlier, under another link
- **THEN** the next round closes the list's copy with reason `replaced`

### Requirement: Only a whole list read closes its postings

A list posting SHALL close (`gone_from_board`) only when its list was read whole
and no longer names it. A list that failed or listed nothing SHALL close none.
A board feed's import SHALL NOT close a list posting.

#### Scenario: A list fails to load
- **WHEN** Jobright's file cannot be read in a round
- **THEN** every open Jobright posting stays open

### Requirement: A scheduled scrape refreshes the repo's job postings snapshot

A GitHub Actions workflow SHALL run the scraper every 6 hours and publish its
feed, gzipped as `feed.json.gz`, as the only commit on the repo's
`job-postings` branch, never on `main` and never through a pull request. It
SHALL NOT publish a feed that does not parse as the backend's job rows, is
empty, or holds fewer than half the last published postings, unless run by
hand with `allow_drop`.

#### Scenario: A normal run
- **WHEN** the scheduled run's feed parses and keeps at least half the last published postings
- **THEN** the `job-postings` branch holds one commit with the new `feed.json.gz`, and `main`, its checks and its releases are untouched

#### Scenario: A broken scrape
- **WHEN** a run's feed holds under half the last published postings
- **THEN** the workflow fails and the published snapshot stays as it was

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
no complete board read has listed and that has not changed for two days, but
only once some board has had two complete reads.

#### Scenario: A posting closed before the stack started
- **WHEN** a seeded posting is listed by no board read for two days after some board's second complete read
- **THEN** it closes with reason `unknown`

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
