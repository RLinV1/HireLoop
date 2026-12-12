## 1. Board logos in the scrape cycle

- [x] 1.1 Columns `logo_url`, `website`, `logo_read_at` on `scraper_schedules` (migration)
- [x] 1.2 Read a board's page once when it first keeps a job; store it; fill its jobs' logo and domain, older ones too
- [x] 1.3 Keep only uploaded images as `company_logo_url`, never a Google favicon link
- [x] 1.4 `logos.py` imports with no `checked_websites.csv`; the API loads the repo's copy; the image ships it

## 2. Website icons from the stack

- [x] 2.1 `company_logos` table with RLS on
- [x] 2.2 Service: read the home page, pick the best icon, public addresses only, robots.txt, byte sniffing, size and time caps, cache hits 30 days and misses 7
- [x] 2.3 Public route `GET /company-logos/{domain}`, only for a domain a posting names
- [x] 2.4 `COMPANY_LOGOS=0` reads nothing

## 3. Web app

- [x] 3.1 `jobLogo`: Brandfetch (optional), upload, stack icon, initials; skip Google favicon links
- [x] 3.2 Route handler `/company-logos/[domain]` that forwards to the API
- [x] 3.3 Drop Google's favicon host from `next.config.ts`

## 4. Tests and docs

- [x] 4.1 Backend tests for the worker and the route; web app tests for `jobLogo`
- [x] 4.2 NO-PHONE-HOME, compose, `.env.example`, CLAUDE.md files, job pipeline and logo docs, session note
