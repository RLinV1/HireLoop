## Why

Curated lists name many JazzHR, Jobvite, UKG and Eightfold postings, and
`boards.csv` had no board on any of them.

## What Changes

- Add 74 JazzHR and 28 Jobvite boards. Each read whole on 2026-12-22 under the
  company name Simplify's and vanshb03's lists state.
- Jobvite: a list-style board gives a clean title and location, not HTML.
- No UKG reader: robots.txt disallows its list address.
- No Eightfold board: the robots check refuses its API.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: a Jobvite posting's title holds no page markup.

## Impact

`scraper/boards.csv`, the Jobvite reader, scraper docs. About 102 more board
reads a run.
