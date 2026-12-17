## Why

Oracle's jobs show the letter O instead of a logo. oracle.com and www.oracle.com answer 403 to HireLoop's honest user agent, and oracle.com/robots.txt redirects to www.oracle.com, which the reader refuses (cross-origin), so the bare domain counts as disallowed. www.oracle.com/favicon.ico answers 200 with a real icon, but `fetch_icon` tried `/favicon.ico` only on the bare domain when no home page could be read. The 403 stored a 7-day miss. keysight.com fails the same way. gdmissionsystems.com answers 403 to every path on both hosts (an Azure WAF challenge): its initials stay.

## What Changes

- When no home page could be read, `fetch_icon` also tries `/favicon.ico` on `www.<domain>`, after the bare domain, with that host's own robots.txt, pinned public addresses, the same limits and a check of the image bytes.
- A miss stored before 2026-12-17 21:00 UTC counts as stale and is read again once. No schema change.
- The user agent, the 403 handling and the robots.txt redirect rule are unchanged.

## Impact

- `backend/app/services/company_logos.py`, `backend/CLAUDE.md`.
- Tests: `backend/tests/test_company_logo_reads.py`, `backend/tests/test_company_logos.py`.
