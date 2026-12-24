# Job Site: names, a filter and a setting

## Changed

- The API sends each job's `site`; cards, job header and Tracker name it, with
  "via Simplify" or "via Jobright" (`docs/search.md`, Job Site).
- `?job_site=` filter on the Jobs page, All Filters and company pages.
- Settings > Job Preferences > Job Sites; migration `f4b1c8a2e935` adds
  `applicant_preferences.hidden_job_sites`.

## Decisions

- Worked out at query time, so no change to `job_postings`.
- Only what the user turned off is stored.
- Company pages follow the setting too: they use the same `GET /jobs`. Their
  directory counts stay global.
- No `job_site` facet: the options are fixed and nothing read the counts.

## After review

- Refused: every site but Simplify hidden (it would hide every job).
- Empty states and the company page say when sites are hidden.
- Home's Top Matches and Auto Apply name the site.
- `?gh_jid=` company pages read as Greenhouse.

## Left

- Database tests run only in CI. The SQL was timed on real data with a hidden
  site (full count about 0.15 s warm, feed page 1 ms): no stored column.
- The new controls have not been looked at on screen.
- The migration is applied by the stack's `migrate` service on the next start.
