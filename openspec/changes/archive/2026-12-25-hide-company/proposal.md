## Why

A user who isn't interested in a company still saw every posting it lists (#364).

## What Changes

- Hide This Company, in a job's menu and on the company's page, takes the company's jobs off the Jobs page, search, top matches, Swipe, the daily digest and Auto Apply's matches, with Undo.
- Settings > Job Preferences lists the hidden companies, each with Show Again.

## Impact

- `backend/` and `frontend/`.
- Migration `d2f6a8c91e34` adds the table `hidden_companies`. It must be applied before the deploy.
