## MODIFIED Requirements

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
