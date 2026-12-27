## Why

Four Oracle company job boards (ACI Worldwide, BNY, UTHealth Houston, Mauser)
never counted as read: Oracle counts 2 or 3 more postings than it lists, the
same on every read. JP Morgan Chase was skipped because its 6,248 postings are
over the 5,000 limit.

## What Changes

- An Oracle board up to 3 postings short of its count is whole, when that is 2%
  or less of the count.
- The size limit goes from 5,000 to 7,500 postings.

Still not read: Albertsons (lists 27 fewer than it counts), AutoZone (9,557
postings, none early-career) and Marriott (its list stops at 10,000 of 11,565).

## Capabilities

### New Capabilities

### Modified Capabilities
- `job-sources`: when an Oracle board counts as read.

## Impact

`scraper/workit_scraper/providers/systems/oracle.py`, its tests and
`scraper/docs/providers.md`. No migration.
