## ADDED Requirements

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
