# Workday jobs from GitHub's snapshot, and what still fails

- Raymond asked whether Workday works. Partly: the live site has ever read 155 of 1,731 Workday boards. The per-data-center fix (`2026-12-27-workday-data-centers.md`) works on the newer data centers; `wd1`, `wd3` and `wd5` hold 1,527 boards and refuse the server.
- Each round now adds the recent Workday jobs GitHub's scraper found that the stack does not hold: 81 when measured.
- Refusals come in spells, not by board (`scraper/docs/workday.md`). A sitemap is refused like the API, so reading those is no way in.
- iCIMS (317 boards) and most Jibe sites cannot be fixed here: iCIMS's customer sites do not resolve in DNS, from home or from the live server.
- Rippling's boards read from a home network with the new API. The live server asks them again at about 10:46 UTC on 2026-12-28.

**Left, Raymond's call:** pausing a refusing data center a few minutes and asking again in the same round, instead of leaving it for three hours. It would read more boards, and it means more requests to a site whose bot check has turned us away. An eight-minute measurement of it from the live server was not run.
