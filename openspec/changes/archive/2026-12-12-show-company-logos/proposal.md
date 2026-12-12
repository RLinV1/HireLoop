## Why

Every card on the Jobs page showed the company's initials, never a logo. The stack's scrape cycle (`backend/app/scraper/worker.py`) never read a board's logo page and wrote `logo_url` and `company_domain` as empty. The fallbacks inherited from WorkIt were Brandfetch (off without a client ID) and Google's favicon service, a third party HireLoop should not send every company domain and the user's IP to.

## What Changes

- The `jobs` service reads each board's own page once for the logo the employer uploaded and the website it names, keeps them on the board's schedule row, and gives them to the board's jobs, older ones included.
- The API serves each company website's own icon from the stack: `GET /company-logos/{domain}` reads the site once (only a domain a posting names, only public addresses, robots.txt honoured, images checked by their bytes), keeps it in a new `company_logos` table and re-reads it after 30 days.
- The web app's card shows: Brandfetch only if the self-hoster set its client ID, then the uploaded logo, then the stack's icon, then initials. It never loads Google's favicon service for a job.
- `COMPANY_LOGOS=0` turns off every logo read.
- `workit_scraper.logos` now imports without `checked_websites.csv` beside it (the API's installed copy has none), and the API image ships that CSV.

## Impact

- `backend/app/scraper/worker.py`, `app/services/company_logos.py`, `app/routers/company_logos.py`, `app/queries/company_logos.py`, `app/models/company_logos.py`, `app/models/scraper.py`, migration `e4b7c2a9d1f3`.
- `frontend/src/lib/job-logo.ts`, `src/app/company-logos/[domain]/route.ts`, `next.config.ts`.
- `scraper/workit_scraper/logos.py`, `selfhost/api.Dockerfile`, `selfhost/docker-compose.yml`, `selfhost/.env.example`, `selfhost/NO-PHONE-HOME.md`.
