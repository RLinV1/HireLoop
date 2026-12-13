## Why

Job cards still showed company initials (R for Rivian, S for Serval) on a running stack. Most cards rely on the stack's own read of the company website's icon (`GET /company-logos/{domain}`), and that read stored every failure as "this site has no icon" for 7 days: a timeout, a dropped connection, a 5xx, an unreachable robots.txt, or a first Jobs page load where twenty cards each read a website at once and ran past the 20-second budget. The browser was also told to keep that 404 for a day. One slow first load left those companies on initials for a week.

The same read also checked a host's addresses and then let httpx resolve the name again to connect, so a DNS answer that changed in between (rebinding) could reach inside the stack (security audit, PR #95).

## What Changes

- A read that could not reach the site just now raises `Unreachable`: nothing is stored, the domain is asked again after 15 minutes, a stored icon (even an old one) is still served, and the 404 is `no-store` so the browser asks again on the next load. A site that answered and has no icon, or refused us (4xx), is still a 7-day miss.
- Each failure is logged as a warning with its reason (`docker compose logs api`).
- Every request goes to the address that was checked, with the host name kept for Host and TLS (as `page_fetch.py` does). A bare IP address is never read, and the address check now also refuses multicast and IPv4-mapped private addresses.
- `workit_scraper.polite.Robots.unreadable(url)` tells a robots.txt that could not be read from one that says no.

## Impact

- `backend/app/services/company_logos.py`, `backend/app/routers/company_logos.py`, `scraper/workit_scraper/polite.py`.
- Tests: `backend/tests/test_company_logo_reads.py` (no database), `backend/tests/test_company_logos.py`.
- PR #95's strict xfail `test_the_request_goes_to_the_address_that_was_checked` passes with this change, so its mark comes off, and its mock handlers that match `request.url.host` need to match the `host` header instead.
