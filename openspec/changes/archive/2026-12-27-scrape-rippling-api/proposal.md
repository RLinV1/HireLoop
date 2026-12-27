## Why

Every Rippling company job board has failed with 403 since 2026-12-18:
`ats.rippling.com` put a Cloudflare check in front of the address the scraper
read. HireLoop does not get around bot checks. Rippling's board API on
`api.rippling.com` answers openly, without a key, with the same shape.

## What Changes

- The Rippling reader lists a board and reads a posting at
  `api.rippling.com/platform/api/ats/v2/board/{token}/jobs`.
- It asks for 1,000 rows, the largest size the API accepts, and skips a board
  with a second page as too large. No board seen had over 102 postings.
- An answer without a list or a count of rows is a failed read, so it closes
  nothing.
- The careers pages a person opens, and every apply link, stay on
  `ats.rippling.com`.
- Boards resting after the 403s are asked again by themselves once their rest
  (24 hours at most) is over.
- Not everything recovers: a posting that already used its 3 description tries
  on 403s stays without a description (`MAX_DESCRIPTION_ATTEMPTS`,
  `backend/app/scraper/descriptions.py`).

Live check, 2026-12-27: this reader read 56 of 60 boards picked at random (1,134
postings); the other 4 are gone (404).

Live check, 2026-12-22 (14 requests, our own User-Agent): the list and record
have every field the reader uses; `pageSize=1001` is a 400; an unknown board is
a 404; `api.rippling.com/robots.txt` is a 404 (no rules).

## Capabilities

### New Capabilities

### Modified Capabilities
- `job-sources`: where Rippling postings are read from.

## Impact

`scraper/workit_scraper/providers/systems/rippling.py`, its tests and
fixtures, `scraper/docs/providers.md`. No new host kind: it is the same hiring
system, already covered in `selfhost/NO-PHONE-HOME.md`.
