## Why

The Jobs page's filters, site names and salary presets are typed by hand in the website and again in each app, so a website change leaves the apps behind until someone edits all of them and people install new versions.

## What Changes

- `shared/app-contract.json` holds the filters once: titles, kinds, choices and limits.
- `node shared/sync.mjs` writes the copy each part ships; CI's Frontend job fails when a copy differs.
- `GET /app-contract` serves the list, open to anyone.
- The website reads its filter choices and limits from the list. Nothing looks different.

## Impact

- New `shared/`, `backend/app/routers/app_contract.py` and `frontend/src/lib/contract-options.ts`; `filter-query.ts` and `job-source.ts` lose their typed lists. No migration and no new outbound call.
- The phone apps move onto the route in later changes.
