## Why

A form with its own Country Code box always listed it under Needs you, because no country code is saved (#284). A profile that holds only a full name of three or more words never filled Middle Name or Middle Initial boxes (#285).

## What Changes

- With no middle name saved, the middle of a saved full name of three or more words (what is left after the saved first and last names) fills Middle Name and Middle Initial boxes, marked to check.
- A phone country code is read from a phone written with one (`+44 ...`, `0044 ...`), else from the saved country, and fills a separate country code box or list, marked to check.

## Impact

`extension/` only: `profile.js` works the two facts out and names them in `to_check`; `options.js` picks a country code option; `fill.js` and `workday.js` mark a `to_check` fact for review. No new data leaves the browser.
