# 2026-12-17: company logo from the www host

Branch `fix/company-logo-www-icon`. OpenSpec change `company-logo-www-icon`
(not archived).

## What changed

Oracle's jobs showed the letter O. Measured on 2026-12-17:

- oracle.com and www.oracle.com answer 403 to our user agent.
- oracle.com/robots.txt redirects to www.oracle.com; `_Reader.robots_txt`
  refuses a cross-origin redirect, so the bare domain counts as disallowed.
- www.oracle.com/favicon.ico answers 200 with a real icon.
- `fetch_icon` tried `/favicon.ico` only on the bare domain, then stored a
  7-day miss.

Fix: with no home page read, `fetch_icon` also tries `/favicon.ico` on
`www.<domain>`. Order, limits and safety rules are unchanged. A miss stored
before `WWW_ICON_FROM` (2026-12-17 21:00 UTC) counts as stale and is read again once.
No migration.

## The other two misses

- keysight.com: same fault as Oracle (bare robots.txt redirects to www, home
  page 403 on www, `www.keysight.com/favicon.ico` is 200).
- gdmissionsystems.com: every path on both hosts, robots.txt and favicon
  included, answers 403 with an Azure WAF JavaScript challenge. Not fixable
  without getting around the block; initials stay.

## Left

- The robots redirect rule was not relaxed; it was not needed.
- The cutoff must be a time already past. A future one made every miss
  stored before it count as stale, so a site with no icon was read on every
  ask (CI's remembered-miss test caught it). A miss the old code writes
  between the cutoff and the deploy waits out its 7 days.
