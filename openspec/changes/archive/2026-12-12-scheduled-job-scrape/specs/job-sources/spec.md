## ADDED Requirements

### Requirement: A scheduled scrape refreshes the repo's job postings snapshot

A GitHub Actions workflow SHALL run the scraper every 6 hours and replace
`backend/data/feed.json` with its feed through a pull request titled
`chore(data): refresh job postings`, which it merges itself. It SHALL NOT
commit a feed that does not parse as the backend's job rows, is empty, or
holds fewer than half the committed postings, unless run by hand with
`allow_drop`.

#### Scenario: A normal run
- **WHEN** the scheduled run's feed parses and keeps at least half the committed postings
- **THEN** `main` gets the new `backend/data/feed.json` in a `chore(data)` commit and no release is made

#### Scenario: A broken scrape
- **WHEN** a run's feed holds under half the committed postings
- **THEN** the workflow fails and the committed snapshot stays as it was

#### Scenario: Nothing changed
- **WHEN** the new feed is identical to the committed one
- **THEN** no pull request is opened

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
