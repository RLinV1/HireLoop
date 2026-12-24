## Why

Job cards guess the site from the link's host, so a SuccessFactors board on the
company's own domain, or a Paylocity link, reads "Company Site". The Jobs page
cannot be filtered by site, and a user cannot turn sites off.

## What Changes

- The API sends each job's site (hiring system, Jobright or company site),
  from the scraper's known system first, then the link's host.
- Cards, the split view, the job page, Home's Top Matches, Auto Apply and the
  Tracker show the real name, and the list it was found through.
- A Job Site filter on the Jobs page, in All Filters and on company pages.
- Settings > Job Preferences gets Job Sites, all ticked; unticked sites are
  hidden. One new column, `applicant_preferences.hidden_job_sites`.

## Impact

- Backend: job queries, `GET /jobs` params, preferences, one migration.
- Frontend: Jobs filters, job cards and header, Home's Top Matches, Auto Apply,
  Tracker, Settings.
- Android: unchanged. It parses the job fields it uses (`android/core`) and
  ignores unknown keys, so the new `site` field does not break it.
