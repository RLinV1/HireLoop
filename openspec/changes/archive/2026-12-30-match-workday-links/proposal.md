# Know a listed Workday job in any form of its link

## Why

The panel offered Add to Tracker on a Workday job the Jobs page already lists. Workday opens one job at several addresses: with a language (`/en-US/`), with another case in the site's name, and with `/apply/...` for the form. HireLoop compared the whole address, so it took them for different jobs.

## What Changes

- A Workday job is matched by its host, career site and job id, as Greenhouse and Eightfold jobs are matched by theirs.
- The panel's title leaves out `XMLNAME`, which Workday puts in an address when the title starts with a number.

## Impact

- `backend/app/queries/applications.py` (`workday_job`), used by the panel's job check, saving by link, tracking and the feed import.
- `extension/src/content/job.js`.
