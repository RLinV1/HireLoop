# Workday from a home computer

- Raymond asked for a script to run by hand on a laptop, since Workday refuses Google Cloud and GitHub: `scraper/publish_from_home.py`. It pushes to `home-postings`, and the Scrape jobs workflow merges that into the snapshot.
- On this Windows laptop every Workday board had failed on an expired root certificate Windows keeps, logged as "robots.txt disallows us". Fixed in `web._context`. After it, 6 of 14 sampled boards on `wd1`, `wd3` and `wd5` read; 7 were refused.
- Duplicates (Raymond's request): snapshot jobs are matched by posting number too, and are added before the Simplify and Jobright step, which closes its own copies. A Jobright copy a user saved or applied to stays, as before.
- iCIMS is included, but none of its 317 hosts had an address in DNS that day.
- First real run: 189 of 1,731 Workday boards in 16 minutes (25 on `wd1`, `wd3` and `wd5`), 221 jobs sent, 59 of them new to the snapshot.

**Decided:** a branch of its own, not `job-postings`, which each run replaces. No schedule: Raymond's computer is not always on.

**Left:** `fix/workday-hosted-scrape` is another, unmerged try at the same problem and touches the same scraper files. Merge or drop it.
