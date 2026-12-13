## 1. Reads that fail for now

- [x] 1.1 `_Reader` notes a failure that may pass (timeout, network, 429 or 5xx, unreadable robots.txt, no DNS answer, the read's own deadline)
- [x] 1.2 `fetch_icon` raises `Unreachable` when the home page could not be reached and no icon was found
- [x] 1.3 `cached_logo` stores nothing for it, serves an older icon if there is one, and waits `RETRY_S` before reading again
- [x] 1.4 The route answers 404 `no-store` for it; each failure is logged with its reason

## 2. Safe reads

- [x] 2.1 Connect to the checked address with Host and SNI kept (DNS rebinding)
- [x] 2.2 Refuse a bare address; use `page_fetch._public` for the address check

## 3. Tests and docs

- [x] 3.1 `tests/test_company_logo_reads.py` and new database tests in `tests/test_company_logos.py`
- [x] 3.2 `backend/CLAUDE.md`, spec, session note
