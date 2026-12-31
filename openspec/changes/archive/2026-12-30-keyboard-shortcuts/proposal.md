## Why

A person going through many jobs had to reach for the mouse for each one (issue 578). Not Interested was never drawn, because nothing kept the choice when it was built. Swipe has kept it since.

## What Changes

- J, K, S, A, X, / and ? work on the Jobs page, search and job pages; J, K, / and ? on the Tracker
- The list of keys has a switch that turns them off
- Not Interested is drawn on job cards and keeps the choice as Swipe's skip, with Undo
- Skipped jobs leave the Jobs page and search, for left swipes on the phone too

## Impact

`components/keyboard-shortcuts.tsx`, the job cards, `ON_THE_JOBS_PAGE` in the API. No migration. Port sync: the phones read the same API, so a skipped job leaves their lists as well; Windows and Mac show the website.
