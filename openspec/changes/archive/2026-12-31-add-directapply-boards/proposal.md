## Why

Jobright's links open jobright.ai, not the employer. Several large employers
there have no board HireLoop reads, but list their postings in a sitemap on
their own careers site. DISH, EchoStar and Boost Mobile share one
(`echostar.directapply.one`, on DirectApply).

## What Changes

- A DirectApply reader, on the TalentBrew reader's sitemap and page code.
- The EchoStar board, and the names Jobright gives its brands (DISH TV, Boost
  Mobile), so their jobs get the employer's link.
- A posting that names another town never fits a Jobright job. The place data
  knows only the state of a small town, and DISH has one title in many of them.
- The shared page parser reads JSON-LD whose `type` is in single quotes.
- The other candidates are written down with the reason each was left out:
  Public Storage's and David's Bridal's terms forbid automated reads, Domino's
  terms limit them and its sitemap names no city, and Rack Room's and Premium
  Retail's sitemaps name no place.

## Impact

- `scraper/workit_scraper/providers/systems/`, `scraper/boards.csv`
- `backend/app/scraper/lists.py`, `backend/app/scraper/same_job.py`, `backend/app/services/`
- One more request to `echostar.directapply.one` for each board read, off with
  the rest of the scraper.
