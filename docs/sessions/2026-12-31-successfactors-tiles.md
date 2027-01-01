# SuccessFactors tiles, and the last job source questions

## What changed

- The SuccessFactors reader reads careers sites that draw tiles. Ten boards in
  `boards.csv` had passed as empty: Edison, AGCO, Mohawk, Paramount, WEC Energy,
  Advanced Energy, Norfolk Southern, PSEG, Primetals and MANN+HUMMEL. Read live,
  they returned 2,110 postings, each matching its site's own count.
- A search page with no count and no "no results" message now fails its read.
  Aramark, BMW Group and Seagate list by script, so they now report a failure
  where they used to report an empty board.
- Issue #728: Gulfstream and Lincoln Financial are retired, because their terms forbid
  robots. Dover moved to Workday, and MANN+HUMMEL to a new host; both rows follow.
- Issue #726: Cornerstone and Avature are not built
  (`scraper/docs/coverage.md`, "Followed up 2027-01-01").

## Still open

- Huntington Ingalls' terms page answers 403, so its terms are unread. It stays.
- 25 SuccessFactors sites allow "personal use only". Whether that should retire
  a board is Raymond's call.
- Schaeffler draws the same tiles. Adding it needs its terms read first.
