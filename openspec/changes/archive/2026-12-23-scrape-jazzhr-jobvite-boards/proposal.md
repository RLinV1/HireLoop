## Why

Curated lists name many JazzHR, Jobvite, UKG and Eightfold postings, and
`boards.csv` had no board on any of them.

## What Changes

- Add 74 JazzHR and 27 Jobvite boards, under the company names Simplify's and
  vanshb03's lists state, checked against each board page's title.
- Retire `lever/wyetechllc`, a second board of Wyetech.
- Leave out `jobvite/firstcash-holdings-inc`: about 61 requests a run for few
  early-career postings.
- Jobvite: follow "Show More" so a board is read whole, not its first 20 of a
  category; a list-style board gives a clean title and location, not HTML; a
  detail page without JSON-LD is read from its HTML.
- JazzHR: locations are read from the live markup.
- No UKG reader: robots.txt disallows its list address.
- No Eightfold board: the robots check refuses its API.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: Jobvite boards are read whole, their titles hold no page
  markup, and JazzHR postings have their locations.

## Impact

`scraper/boards.csv`, the JazzHR and Jobvite readers, `robots_urls`, scraper
docs. About 100 more boards a run, and 23 Jobvite search pages.
