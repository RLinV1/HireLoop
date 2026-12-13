# 2026-12-12: Logos stuck on initials after a failed read

## What changed

Raymond's stack showed initials (R for Rivian, S for Serval) on job cards.
Rivian's jobs have no uploaded logo, only `company_domain` `rivian.com`, so
their card depends on the stack reading rivian.com's icon. That read stored
**every** failure as a 7-day miss and told the browser to keep the 404 for a
day: a timeout, a dropped connection, a 5xx, an unreachable robots.txt, or the
20-second budget running out while twenty cards read their websites at once
on the first Jobs page load.

- `services/company_logos.py`: a failure that may pass raises `Unreachable`.
  Nothing is stored, a stored icon is still served, the domain waits
  `RETRY_S` (15 min, in memory) before the next read, and each failure is
  logged as a warning with its reason. A site that answered with no icon, or
  refused us with a 4xx, is still a 7-day miss.
- `routers/company_logos.py`: `Unreachable` answers 404 `no-store`.
- Each request goes to the address `_check_host` checked, with Host and SNI
  kept (DNS rebinding, PR #95's finding). Bare addresses are refused;
  `page_fetch._public` does the address check.
- `workit_scraper.polite.Robots.unreadable(url)`.

## Decisions

- Retry window in memory, not a column: no migration (other open PRs add
  migrations) and a restart is a fair time to try again.
- Pinning reuses page_fetch's pattern instead of a custom DNS transport.

## Not checked

- No running stack here, and the sandbox can't reach company sites, so the
  live cause on Raymond's machine is unconfirmed. `docker compose logs api |
  grep "Company logo"` now says why each read failed.
- Database tests skip here (Ubuntu's pgvector 0.6); unit tests pass.

## How to pick up

Misses already stored before this change stay for up to 7 days. To read
them again now:
`docker compose -f selfhost/docker-compose.yml exec db psql -U postgres -c "DELETE FROM company_logos WHERE content IS NULL"`
