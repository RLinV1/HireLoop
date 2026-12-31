# A SmartRecruiters form joins the job it belongs to

## Why

Raymond's Tracker showed one City of New York job twice: once from the Jobs page and once as "Oneclick Ui". SmartRecruiters' form has an address of its own that names no posting number, so HireLoop took it for another job.

## What Changes

- When a person fills a SmartRecruiters form and already tracks one listed job of that company with that title, the form joins that job. Titles that differ only in punctuation count as the same.
- Pairs already on the Tracker are joined by the next jobs round, once nobody has worked on them for an hour.
- The listed job is always the one kept. Between a company job board and a public list, the board's job still wins, as before.
- Each join is listed in Admin, Duplicates, where Restore undoes it. A restored pair is not joined again.

## Impact

`backend/app/services/form_copies.py`, `POST /jobs/added-by-link` and the jobs round. No migration, and the API's shape does not change, so extensions 0.18 and 0.19 get the fix too.
