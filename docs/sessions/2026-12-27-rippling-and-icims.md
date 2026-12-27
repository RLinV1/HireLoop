# Rippling boards read again, and why iCIMS reads nothing

- Raymond asked that every job board gets read. That reverses "leave the Rippling scraper out" (2026-12-22).
- Rippling: all 167 boards failed since 2026-12-18, when its careers site put up a bot check. HireLoop doesn't get around bot checks. The reader now uses Rippling's open board API on `api.rippling.com`, with our own User-Agent. 56 of 60 boards read in a live check.
- iCIMS (317 boards) and most Jibe sites (94): iCIMS itself has been offline for all customers since 2026-12-17. Nothing to fix here; the boards come back by themselves (`scraper/docs/providers.md`).
- Workday still takes many rounds to go round its 1,731 boards, because most of its data centers refuse part of the requests (`scraper/docs/workday.md`).
