# 2026-12-12: Company logos on the Jobs page

## What changed

Raymond asked why job cards had no logos. Cause: the stack's scrape cycle
(`backend/app/scraper/worker.py`) never read a board's logo page and wrote
`logo_url` and `company_domain` as None, so every card fell back to initials.
The inherited fallbacks were Brandfetch (needs a client ID) and Google's
favicon service.

- The `jobs` service now reads each board's page once (`logos.fetch` for one
  board) when the board first keeps a job, stores it on `scraper_schedules`
  (`logo_url`, `website`, `logo_read_at`), and fills the board's jobs, older
  ones included.
- `GET /company-logos/{domain}` (API) and `/company-logos/[domain]` (web
  app route) serve each company website's own icon, read once and kept in
  `company_logos`.
- `jobLogo`: Brandfetch (optional) → uploaded logo → stack icon → initials.
  Google favicon links are skipped.
- `COMPANY_LOGOS=0` turns every logo read off (NO-PHONE-HOME updated).
- `workit_scraper.logos` crashed on import in the API's virtualenv (no
  `checked_websites.csv`); it now loads without it and the API loads the
  repo's copy. The API image ships the CSV.

## Decisions

- Self-hosted icon cache instead of a third-party logo API: no company domain
  or user IP goes to Google or Brandfetch by default.
- The route is public like the Jobs page, but reads only domains a posting
  names, only public IPs, with byte sniffing, a 512 KB cap and a 20 s budget.
- Only uploaded images are stored as `company_logo_url`.

## What is left

- Not checked in a full running stack in this session (cloud sandbox blocks
  most company sites); unit and database tests pass, and a live read of
  gitlab.com's icon worked.
- The first round after the update reads each kept board's page once, so it
  runs longer than usual.
- The landing page's demo art still loads Google favicons (sample companies).
- An added job (`services/added_logos.py`) still stores a Google favicon link;
  the web app ignores it and uses the domain.

## How to pick up

`backend/CLAUDE.md` ("Company logos"), `backend/app/services/company_logos.py`,
`frontend/src/lib/job-logo.ts`, `scraper/docs/logos.md`.
