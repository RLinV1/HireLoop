## Why

Scrape Health showed iCIMS at 0 of 317 boards read and Workday at 1,603 of 1,770, with nothing to say why. The live site's own records and direct checks give these causes:

- **iCIMS:** iCIMS took its customers' sites offline on 2026-12-17. None of the 317 hosts has an address in DNS. The worker logged this as "robots.txt", which reads as a refusal.
- **Workday, 167 boards:** 148 careers sites forbid bots in robots.txt, 15 are closed to the public (403 and 401 from Workday itself), 3 are too large, and 1 was turned down because its count runs 2 over its 2,072 postings.
- **Wrongly counted as read:** boards that no longer exist. All 44 that GitHub's last run found gone were in the 1,603.
- **Wrongly read:** a robots.txt that Workday refused with a 429 counted as "no rules", so four boards whose rules forbid it were read once each.

## What Changes

- A board whose site cannot be reached is reported as "unreachable", apart from one whose robots.txt says no.
- A 429 on robots.txt is no longer permission. Workday's is asked again, then the board waits for a later try.
- A Workday list within 1 in 500 of its count is a whole read.
- Scrape Health no longer counts a board as read when its newest answer is "no such board" or a robots.txt that forbids it, and names why the others are not read.

## Impact

- `scraper/`: `polite.py`, `board_read.py`, the Workday reader.
- `backend/`: the worker's log of missing boards, `GET /admin/scrape-health` (`systems[].unread`), a company logo behind a 429 is tried again later.
- `frontend/`: the Boards by Hiring System card.
- iCIMS stays at 0 until iCIMS returns. Its boards are asked again within a day and need no change.
- No migration.
